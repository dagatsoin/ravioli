/**
 * The operation "assign an entry" of the random replay (generator option `reconcile`, spec/API.md section 5,
 * "Assigning an entry"; choice 55). This file draws the entry and computes, from the entry and the state before the
 * assignment only, what the assignment must give; `exec.ts` runs it inside the step and compares.
 *
 * The entry is drawn from the live state of a node place (a model field, or a list, a map or a set field), in one of two
 * forms: the user snapshot (no `$id`) or the wire form (`$id` on the models, and the collections sometimes as `$list`,
 * `$map`, `$set`), with random edits: a leaf changed, an element dropped, added or reordered, a `$id` stripped, an
 * instance given in place of its entry. It never reads the core under test to say what is expected: the rules written
 * here are the ones of the spec ("Which node a model entry is for", "A list of models", "A map", "A set", "The leaves
 * of a node").
 *
 * Postconditions given back by `plan.check` (once the assignment ran, inside the step):
 *  - the content of the place is the content the entry stands for (defaults applied, opaque values left out);
 *  - every node the rule keeps or moves is the same instance, a node named by an unknown `$id` carries it;
 *  - a set reads in the order of the entry, a map given as a record keeps its kept keys in place and appends the new
 *    ones, a map given as `$map` reads in the order of its array.
 * `plan.edited` is false when the entry is exactly the content of the place: the assignment must then change nothing.
 */
import { Rng } from './rng'
import {
  CUSTOM_NAME, FieldSpec, FROZEN_POOL, genInput, ItemSpec, modelOf, ModelSpec, OPAQUE_NAME, Prim, SchemaSpec, Skip, STRINGS,
} from './schema'

export interface EntryEnv {
  schema: SchemaSpec
  api: any
  /** every model alive before the assignment, with its spec */
  models: Array<{ inst: any; spec: ModelSpec }>
  /** the instances of the subtree of a model (itself included) */
  subtreeOf: (inst: any, spec: ModelSpec) => Set<any>
  /** the id of a live instance of this model, or undefined (a fresh draw at each call) */
  refIdFor: (target: string) => string | undefined
}

/** A node place: the field `field` of `owner`, of type `spec` (a model, a nullable model, a list, a map or a set). */
export interface Place {
  owner: any
  field: string
  spec: FieldSpec
}

/** The node places of a walk of the live state (`collect` of exec.ts): model fields, nullable model fields, collection fields. */
export function placesOf(col: {
  slots: Array<{ kind: string; owner: any; field: string; target: string }>
  lists: Array<{ owner: any; field: string; item: ItemSpec }>
  maps: Array<{ owner: any; field: string; item: ItemSpec }>
  sets: Array<{ owner: any; field: string; item: Prim }>
}): Place[] {
  const spec = (s: FieldSpec): FieldSpec => s
  return [
    ...col.slots
      .filter(s => s.kind === 'req' || s.kind === 'null')
      .map(s => ({ owner: s.owner, field: s.field, spec: spec(s.kind === 'req' ? { k: 'model', name: s.target } : { k: 'nullModel', name: s.target }) })),
    ...col.lists.map(l => ({ owner: l.owner, field: l.field, spec: spec({ k: 'list', item: l.item }) })),
    ...col.maps.map(m => ({ owner: m.owner, field: m.field, spec: spec({ k: 'map', item: m.item }) })),
    ...col.sets.map(s => ({ owner: s.owner, field: s.field, spec: spec({ k: 'set', item: s.item }) })),
  ]
}

export interface EntryPlan {
  /** what is assigned to the field */
  entry: any
  /** false: the entry is the content of the place, so nothing may change */
  edited: boolean
  /** the instances that the entry names itself (an instance given in place of an entry) */
  instances: number
  /** the places read as empty because their occupant is named elsewhere in the entry (0: the entry displaces nothing) */
  displaced: number
  /** the problems found in the place after the assignment (empty: the postconditions hold) */
  check: (placeNow: any) => string[]
}

const NOACT = Symbol('no actual node')

/**
 * Entries drawn so far (all runs of this module) that displace a node: a place read without `$id` whose occupant is named
 * elsewhere in the entry. `reconcile-replay.test.ts` requires it above zero (the counter lives here, `exec.ts` stays as it is).
 */
export const stats = { displacedEntries: 0 }

const primValue = (k: Prim, rng: Rng): any => (k === 'str' ? rng.pick(STRINGS) : k === 'num' ? rng.int(5) : rng.bool())

function otherPrim(k: Prim, v: any, rng: Rng): any {
  if (k === 'str') return rng.pick(STRINGS.filter(s => s !== v))
  if (k === 'num') return (Number(v) + 1 + rng.int(3)) % 7
  return !v
}

interface Ctx {
  env: EntryEnv
  rng: Rng
  /** probability of an edit at each place where one is possible */
  p: number
  ids: boolean
  edited: boolean
  /** instance given in an entry, with the content it has before the assignment */
  insts: Map<any, string>
  refs: Array<{ holder: any; key: string; id: string; nullify: boolean }>
  /** the inputs drawn for the new nodes */
  added: any[]
}

const isInst = (ctx: { insts: Map<any, any> }, e: any): boolean => e !== null && typeof e === 'object' && ctx.insts.has(e)

// ---------------------------------------------------------------------------------------------------
// content, as a string: the same function reads a live node and an entry

const sortedObject = (pairs: Array<[string, any]>): any => {
  const out: any = {}
  for (const [k, v] of pairs.slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) out[k] = v
  return out
}

function normLive(env: EntryEnv, s: FieldSpec | ItemSpec, v: any): any {
  switch (s.k) {
    case 'str': case 'num': case 'bool': return v
    case 'model': case 'nullModel': return v === null || v === undefined ? null : normModelLive(env, s.name, v)
    case 'list': return v.toArray().map((x: any) => normLive(env, s.item, x))
    case 'map': return sortedObject((Array.from(v.entries()) as Array<[string, any]>).map(([k, x]) => [k, normLive(env, s.item, x)]))
    case 'set': return Array.from(v.values())
    case 'frozen': return JSON.stringify(v)
    case 'opaque': return 'opaque'
    case 'custom': return v === null ? null : v.n
    case 'ref': return v === null ? null : env.api.idOf(v)
  }
}

export function normModelLive(env: EntryEnv, name: string, inst: any): any {
  const out: any = {}
  for (const f of modelOf(env.schema, name).fields) out[f.name] = normLive(env, f.spec, inst[f.name])
  return out
}

function normEntry(ctx: Pick<Ctx, 'env' | 'insts'>, s: FieldSpec | ItemSpec, e: any): any {
  switch (s.k) {
    case 'str': case 'num': case 'bool': return e
    case 'model': case 'nullModel': {
      if (e === null || e === undefined) return null
      if (isInst(ctx, e)) return normModelLive(ctx.env, s.name, e)
      const out: any = {}
      for (const f of modelOf(ctx.env.schema, s.name).fields) out[f.name] = normEntry(ctx, f.spec, e[f.name])
      return out
    }
    case 'list': {
      if (e === undefined || e === null) return []
      const items: any[] = Array.isArray(e) ? e : e.$list.map((c: any) => c.value)
      return items.map(x => normEntry(ctx, s.item, x))
    }
    case 'map': {
      if (e === undefined || e === null) return {}
      const pairs: Array<[string, any]> = Array.isArray(e.$map)
        ? e.$map.map((c: any) => [c.$key, c.value])
        : Object.keys(e).map(k => [k, e[k]])
      return sortedObject(pairs.map(([k, x]) => [k, normEntry(ctx, s.item, x)]))
    }
    case 'set': {
      if (e === undefined || e === null) return []
      const values: any[] = Array.isArray(e) ? e : e.$set
      return Array.from(new Set(values))
    }
    case 'frozen': return JSON.stringify(e === undefined ? FROZEN_POOL[s.initial] : e)
    case 'opaque': return 'opaque'
    case 'custom': return e === null || e === undefined ? null : e.state.n
    case 'ref': return e === null || e === undefined ? null : e.$ref
  }
}

// ---------------------------------------------------------------------------------------------------
// drawing the entry

function newInput(ctx: Ctx, name: string): any {
  try {
    const input = genInput(ctx.env.schema, name, ctx.rng, 1, t => ctx.env.refIdFor(t), false)
    ctx.added.push(input)
    return input
  } catch (e) {
    if (e instanceof Skip) return undefined
    throw e
  }
}

function buildModel(ctx: Ctx, name: string, inst: any): any {
  if (inst === null || inst === undefined) throw new Skip('a required field is vacated inside the step')
  const out: any = {}
  if (ctx.ids && !ctx.rng.bool(0.1)) out.$id = ctx.env.api.idOf(inst)
  for (const f of modelOf(ctx.env.schema, name).fields) {
    const e = buildField(ctx, f.spec, inst[f.name])
    if (e === undefined) continue
    out[f.name] = e
    if (f.spec.k === 'ref' && e !== null) ctx.refs.push({ holder: out, key: f.name, id: e.$ref, nullify: f.spec.nullify })
  }
  return out
}

/** One element of a list or a map: a model entry (or the instance itself), or a primitive, possibly edited. */
function buildItem(ctx: Ctx, item: ItemSpec, x: any, allowInstance: boolean): any {
  if (item.k !== 'model') {
    if (!ctx.rng.bool(ctx.p)) return x
    ctx.edited = true
    return otherPrim(item.k, x, ctx.rng)
  }
  if (allowInstance && ctx.ids && ctx.rng.bool(0.1)) {
    ctx.insts.set(x, JSON.stringify(normModelLive(ctx.env, item.name, x)))
    return x
  }
  return buildModel(ctx, item.name, x)
}

function newItem(ctx: Ctx, item: ItemSpec): any {
  return item.k === 'model' ? newInput(ctx, item.name) : primValue(item.k, ctx.rng)
}

function buildField(ctx: Ctx, s: FieldSpec, v: any): any {
  const rng = ctx.rng
  switch (s.k) {
    case 'str': case 'num': case 'bool':
      if (!rng.bool(ctx.p)) return v
      ctx.edited = true
      return otherPrim(s.k, v, rng)
    case 'model':
      return buildModel(ctx, s.name, v)
    case 'nullModel': {
      if (v === null) {
        if (rng.bool(ctx.p)) {
          const n = newInput(ctx, s.name)
          if (n !== undefined) {
            ctx.edited = true
            return n
          }
        }
        // the empty value of a model place is null; undefined is INVALID_VALUE (spec/API.md section 4).
        // The draw is kept so that the random stream (and so every seed) stays the same.
        rng.bool(0.5)
        return null
      }
      if (rng.bool(ctx.p * 0.5)) {
        ctx.edited = true
        return null
      }
      return buildModel(ctx, s.name, v)
    }
    case 'list': {
      const els: any[] = []
      for (const x of v.toArray()) {
        if (rng.bool(ctx.p * 0.6)) {
          ctx.edited = true
          continue
        }
        els.push(buildItem(ctx, s.item, x, true))
      }
      if (rng.bool(ctx.p * 0.6)) {
        const n = newItem(ctx, s.item)
        if (n !== undefined) {
          els.splice(rng.int(els.length + 1), 0, n)
          ctx.edited = true
        }
      }
      if (els.length > 1 && rng.bool(ctx.p * 0.4)) {
        els.reverse()
        ctx.edited = true
      }
      if (s.item.k === 'model') {
        const named = els.map(e => isInst(ctx, e) || typeof e.$id === 'string')
        if (named.some(x => x) && named.some(x => !x)) ctx.edited = true // the elements without $id are new nodes
        if (ctx.ids && els.every(e => !isInst(ctx, e) && typeof e.$id === 'string') && rng.bool(0.4)) {
          return { $list: els.map(e => ({ $id: e.$id, value: e })) }
        }
      }
      return els
    }
    case 'map': {
      const pairs: Array<[string, any]> = []
      for (const [k, x] of Array.from(v.entries()) as Array<[string, any]>) {
        if (rng.bool(ctx.p * 0.6)) {
          ctx.edited = true
          continue
        }
        pairs.push([k, buildItem(ctx, s.item, x, false)])
      }
      if (rng.bool(ctx.p * 0.6)) {
        const key = `k${10 + rng.int(5)}`
        const n = pairs.some(([k]) => k === key) ? undefined : newItem(ctx, s.item)
        if (n !== undefined) {
          pairs.push([key, n])
          ctx.edited = true
        }
      }
      if (ctx.ids && rng.bool(0.3)) {
        if (pairs.length > 1 && rng.bool(ctx.p * 0.7)) {
          pairs.reverse()
          ctx.edited = true
        }
        return { $map: pairs.map(([k, e]) => ({ $key: k, value: e })) }
      }
      const rec: any = {}
      for (const [k, e] of pairs) rec[k] = e
      return rec
    }
    case 'set': {
      const values: any[] = []
      for (const x of Array.from(v.values())) {
        if (rng.bool(ctx.p * 0.6)) {
          ctx.edited = true
          continue
        }
        values.push(x)
      }
      if (rng.bool(ctx.p * 0.6)) {
        const n = primValue(s.item, rng)
        if (!values.includes(n)) {
          values.splice(rng.int(values.length + 1), 0, n)
          ctx.edited = true
        }
      }
      if (values.length > 1 && rng.bool(ctx.p * 0.3)) {
        values.reverse()
        ctx.edited = true
      }
      if (values.length > 0 && rng.bool(0.1)) values.push(values[0]) // a value given twice counts once
      return ctx.ids && rng.bool(0.3) ? { $set: values } : values
    }
    case 'frozen': {
      if (!rng.bool(ctx.p * 0.5)) return v
      ctx.edited = true
      return FROZEN_POOL[rng.int(FROZEN_POOL.length)]
    }
    case 'opaque':
      if (v === null) return rng.bool(0.5) ? null : undefined
      return rng.bool(0.3) ? undefined : { $opaque: OPAQUE_NAME }
    case 'custom': {
      if (v === null) return rng.bool(0.5) ? null : undefined
      let n = v.n
      if (rng.bool(ctx.p * 0.5)) {
        ctx.edited = true
        n = (n + 1 + rng.int(3)) % 7
      }
      return { $custom: CUSTOM_NAME, state: { n } }
    }
    case 'ref':
      return v === null ? (rng.bool(0.5) ? null : undefined) : { $ref: ctx.env.api.idOf(v) }
  }
}

// ---------------------------------------------------------------------------------------------------
// which node an entry is for (the rules of the spec), walked against the state before

interface Pre {
  /** children of a model, read before the assignment: the instance of a model field, the elements of a list, the Map of a map */
  kids: Map<any, any>
  byId: Map<string, any>
}

interface Walk {
  ctx: Pick<Ctx, 'env' | 'insts'>
  pre: Pre
  /** the nodes the whole entry names (instances and `$id` of live nodes), known before any place is matched */
  named: Set<any>
  /** called when a place read without `$id` is read as empty because its occupant is named elsewhere */
  displaced?: () => void
  visit: (name: string, entry: any, base: any, actual: any) => void
}

/**
 * The first reading of the entry (spec/API.md section 5, "A node that the entry names is never matched by place"): the
 * live nodes named by an instance or by the `$id` of a model entry, wherever they stand, read with the types of the
 * places and model entries only (a leaf is not read: a `$id` key inside a frozen value names nothing).
 */
function namesOf(ctx: Pick<Ctx, 'env' | 'insts'>, pre: Pre, s: FieldSpec | ItemSpec, e: any, into: Set<any>): void {
  if (e === null || e === undefined) return
  const model = (name: string, x: any): void => {
    if (isInst(ctx, x)) {
      into.add(x)
      return
    }
    if (typeof x.$id === 'string') {
      const n = pre.byId.get(x.$id)
      if (n !== undefined) into.add(n)
    }
    for (const f of modelOf(ctx.env.schema, name).fields) namesOf(ctx, pre, f.spec, x[f.name], into)
  }
  if (s.k === 'model' || s.k === 'nullModel') model(s.name, e)
  else if (s.k === 'list' && s.item.k === 'model') {
    for (const x of Array.isArray(e) ? e : e.$list.map((c: any) => c.value)) model(s.item.name, x)
  } else if (s.k === 'map' && s.item.k === 'model') {
    const values: any[] = Array.isArray(e.$map) ? e.$map.map((c: any) => c.value) : Object.keys(e).map(k => e[k])
    for (const x of values) model(s.item.name, x)
  }
}

function preOf(env: EntryEnv): Pre {
  const kids = new Map<any, any>()
  const byId = new Map<string, any>()
  for (const m of env.models) {
    byId.set(env.api.idOf(m.inst), m.inst)
    const k: any = {}
    for (const f of m.spec.fields) {
      const s = f.spec
      const v = m.inst[f.name]
      if (s.k === 'model' || s.k === 'nullModel') k[f.name] = v
      else if (s.k === 'list' && s.item.k === 'model') k[f.name] = v.toArray()
      else if (s.k === 'map' && s.item.k === 'model') k[f.name] = new Map(Array.from(v.entries()) as any)
    }
    kids.set(m.inst, k)
  }
  return { kids, byId }
}

const child = (actual: any, f: (a: any) => any): any => (actual === NOACT ? NOACT : actual === null || actual === undefined ? null : f(actual))

function walkModel(w: Walk, name: string, entry: any, occupant: any, actual: any): void {
  if (isInst(w.ctx, entry)) {
    w.visit(name, entry, entry, actual)
    return
  }
  const id = typeof entry.$id === 'string' ? entry.$id : undefined
  let base: any
  if (id !== undefined) base = w.pre.byId.get(id) ?? null
  else if (occupant !== null && occupant !== undefined && w.named.has(occupant)) {
    // the occupant is named elsewhere in the entry: this place is read as empty, a new node is built here
    base = null
    if (w.displaced) w.displaced()
  } else base = occupant
  w.visit(name, entry, base, actual)
  const kids = base !== null && base !== undefined ? w.pre.kids.get(base) : undefined
  for (const f of modelOf(w.ctx.env.schema, name).fields) {
    const s = f.spec
    const v = entry[f.name]
    const a = child(actual, x => x[f.name])
    if ((s.k === 'model' || s.k === 'nullModel') && v !== null && v !== undefined) {
      walkModel(w, s.name, v, kids ? (kids[f.name] ?? null) : null, a)
    } else if (s.k === 'list' && s.item.k === 'model' && v !== null && v !== undefined) {
      walkList(w, s.item.name, v, kids ? kids[f.name] : [], a)
    } else if (s.k === 'map' && s.item.k === 'model' && v !== null && v !== undefined) {
      walkMap(w, s.item.name, v, kids ? kids[f.name] : new Map(), a)
    }
  }
}

function walkList(w: Walk, name: string, v: any, preItems: any[], actual: any): void {
  const items: any[] = Array.isArray(v) ? v : v.$list.map((c: any) => c.value)
  const byIdentity = items.some(x => isInst(w.ctx, x) || typeof x.$id === 'string')
  // by position, the occupants that the entry names elsewhere are set aside: the positions count the others
  const unnamed = byIdentity ? preItems : preItems.filter(p => !w.named.has(p))
  items.forEach((x, i) => {
    walkModel(w, name, x, byIdentity ? null : (unnamed[i] ?? null), child(actual, a => a.at(i)))
  })
}

function walkMap(w: Walk, name: string, v: any, preMap: Map<string, any>, actual: any): void {
  const pairs: Array<[string, any]> = Array.isArray(v.$map) ? v.$map.map((c: any) => [c.$key, c.value]) : Object.keys(v).map(k => [k, v[k]])
  for (const [k, x] of pairs) walkModel(w, name, x, preMap.get(k) ?? null, child(actual, a => a.get(k)))
}

/** What the place holds before the assignment: the occupant of a model field, the elements of a list, the Map of a map. */
function slotBefore(s: FieldSpec, live: any): any {
  if (s.k === 'model' || s.k === 'nullModel') return live
  if (s.k === 'list') return live.toArray()
  if (s.k === 'map') return new Map(Array.from(live.entries()) as any)
  return undefined
}

function walkPlace(w: Walk, s: FieldSpec, slot: any, entry: any, actual: any): void {
  if ((s.k === 'model' || s.k === 'nullModel') && entry !== null && entry !== undefined) walkModel(w, s.name, entry, slot, actual)
  else if (s.k === 'list' && s.item.k === 'model') walkList(w, s.item.name, entry, slot, actual)
  else if (s.k === 'map' && s.item.k === 'model') walkMap(w, s.item.name, entry, slot, actual)
}

const scanRefs = (v: any, into: string[]): void => {
  if (v === null || typeof v !== 'object') return
  if (Array.isArray(v)) {
    v.forEach(x => scanRefs(x, into))
    return
  }
  if (typeof v.$ref === 'string') into.push(v.$ref)
  for (const k of Object.keys(v)) if (k !== '$ref') scanRefs(v[k], into)
}

/** The model entries of an entry (itself included), instances left out. */
function modelEntriesBelow(ctx: Pick<Ctx, 'env' | 'insts'>, name: string, e: any, out: Set<any>): void {
  if (e === null || e === undefined || isInst(ctx, e)) return
  out.add(e)
  for (const f of modelOf(ctx.env.schema, name).fields) {
    const s = f.spec
    const v = e[f.name]
    if (v === null || v === undefined) continue
    if ((s.k === 'model' || s.k === 'nullModel')) modelEntriesBelow(ctx, s.name, v, out)
    else if (s.k === 'list' && s.item.k === 'model') for (const x of Array.isArray(v) ? v : v.$list.map((c: any) => c.value)) modelEntriesBelow(ctx, s.item.name, x, out)
    else if (s.k === 'map' && s.item.k === 'model') for (const x of Array.isArray(v.$map) ? v.$map.map((c: any) => c.value) : Object.keys(v).map(k => v[k])) modelEntriesBelow(ctx, s.item.name, x, out)
  }
}

/**
 * Makes the entry name the occupant of a place that it reads without `$id`: a model entry X (no `$id`, matched with an
 * occupant O) and another model entry Y of the same model, outside X, that gets the `$id` of O. Y is read first (it names
 * O), so X is read as empty and builds a new node. Undone when the walk shows no displacement (X read by position in a
 * list that is now read by identity, for example). Returns whether the entry was changed.
 */
function provokeDisplacement(ctx: Ctx, pre: Pre, s: FieldSpec, slot: any, entry: any, rng: Rng): boolean {
  const named0 = new Set<any>()
  namesOf(ctx, pre, s, entry, named0)
  const found: Array<{ name: string; e: any; base: any }> = []
  const collect: Walk = { ctx, pre, named: named0, visit: (name, e, base) => { if (!isInst(ctx, e)) found.push({ name, e, base }) } }
  walkPlace(collect, s, slot, entry, NOACT)
  const xs = found.filter(f => f.e.$id === undefined && f.base !== null && f.base !== undefined && !named0.has(f.base))
  if (xs.length === 0) return false
  const x = rng.pick(xs)
  const inside = new Set<any>()
  modelEntriesBelow(ctx, x.name, x.e, inside)
  const ys = found.filter(f => f.name === x.name && !inside.has(f.e))
  if (ys.length === 0) return false
  const y = rng.pick(ys)
  const had = Object.prototype.hasOwnProperty.call(y.e, '$id')
  const before = y.e.$id
  // the wire form of a list gives the id twice, on the cell and on the value: both change together
  const setCells = (v: any, id: string): void => {
    if (v === null || typeof v !== 'object' || isInst(ctx, v)) return
    if (Array.isArray(v)) {
      v.forEach(c => setCells(c, id))
      return
    }
    if (v.value === y.e && typeof v.$id === 'string') v.$id = id
    for (const k of Object.keys(v)) if (k !== 'value' || v.value !== y.e) setCells(v[k], id)
  }
  const naming = env_idOf(ctx, x.base)
  y.e.$id = naming
  if (typeof before === 'string') setCells(entry, naming)
  let count = 0
  const named1 = new Set<any>()
  namesOf(ctx, pre, s, entry, named1)
  const probe: Walk = { ctx, pre, named: named1, displaced: () => { count++ }, visit: () => {} }
  walkPlace(probe, s, slot, entry, NOACT)
  if (count > 0) return true
  if (had) y.e.$id = before
  else delete y.e.$id
  if (typeof before === 'string') setCells(entry, before)
  return false
}

const env_idOf = (ctx: Pick<Ctx, 'env'>, inst: any): string => ctx.env.api.idOf(inst)

// ---------------------------------------------------------------------------------------------------

/**
 * Draws an entry for the place and computes what it must give. `form` is a small integer that picks the shape of the
 * entry: the share of edits (none in half of the cases, so that the empty step is exercised) and the use of `$id`.
 * Throws `Skip` when no valid entry can be built (a vacated required field, a required reference with no target).
 */
export function planEntry(env: EntryEnv, place: Place, rng: Rng, form: number): EntryPlan {
  const ctx: Ctx = {
    env, rng, p: [0, 0, 0.12, 0.3][form % 4], ids: Math.floor(form / 4) % 4 !== 0,
    edited: false, insts: new Map(), refs: [], added: [],
  }
  const live = place.owner[place.field]
  let entry = buildField(ctx, place.spec, live)
  // The case "by position with named children" (spec/API.md choice 55, precision): the `$id` of every element of a list
  // of models is stripped, the nested entries keep theirs, so the list is read by position while its children name nodes
  // that the positions would otherwise match. The default seeds never meet it, so it is drawn on purpose. It draws after
  // everything else, so the entry of every other case is the one it was before.
  if (place.spec.k === 'list' && place.spec.item.k === 'model' && ctx.ids) {
    const items: any[] = Array.isArray(entry) ? entry : entry.$list.map((c: any) => c.value)
    if (items.length > 1 && !items.some(x => isInst(ctx, x)) && rng.bool(0.5)) {
      for (const x of items) delete x.$id
      entry = items
    }
  }
  const pre = preOf(env)
  const named = new Set<any>()
  namesOf(ctx, pre, place.spec, entry, named)
  // The case "an occupant named elsewhere" (spec/API.md choice 55, precision): the default draw almost never makes an entry
  // name the occupant of a place that is read without `$id`, so it is provoked on purpose (half of the entries that can
  // carry it). It draws after everything else, and only in this operation, so no other option's stream changes.
  if (rng.bool(0.5) && provokeDisplacement(ctx, pre, place.spec, slotBefore(place.spec, live), entry, rng)) {
    named.clear()
    namesOf(ctx, pre, place.spec, entry, named)
  }
  let displaced = 0
  const slot = slotBefore(place.spec, live)
  const oldKeys: string[] = place.spec.k === 'map' ? (Array.from(live.keys()) as string[]) : []

  // the nodes the entry keeps, and the ones that leave
  const kept = new Set<any>()
  const w: Walk = {
    ctx, pre, named,
    displaced: () => {
      displaced++
      ctx.edited = true
    },
    visit: (name, e, base) => {
      if (base === null || base === undefined) return
      kept.add(base)
      if (isInst(ctx, e)) for (const x of env.subtreeOf(base, modelOf(env.schema, name))) kept.add(x)
    },
  }
  walkPlace(w, place.spec, slot, entry, NOACT)
  const before = new Set<any>()
  const s = place.spec
  const addTree = (name: string, inst: any): void => {
    if (inst !== null && inst !== undefined) for (const x of env.subtreeOf(inst, modelOf(env.schema, name))) before.add(x)
  }
  if (s.k === 'model' || s.k === 'nullModel') addTree(s.name, live)
  else if (s.k === 'list' && s.item.k === 'model') for (const x of live.toArray()) addTree(s.item.name, x)
  else if (s.k === 'map' && s.item.k === 'model') for (const x of live.values()) addTree(s.item.name, x)
  const leaves = (inst: any): boolean => before.has(inst) && !kept.has(inst)

  // a reference of the entry to a node that the entry itself drops: a nullify reference is given as null, a plain one
  // cannot be written (the step would be refused on a case the replay cannot tell from its own error): skip
  for (const r of ctx.refs) {
    const target = pre.byId.get(r.id)
    if (target === undefined || !leaves(target)) continue
    if (!r.nullify) throw new Skip('a plain reference to a node that the entry drops')
    r.holder[r.key] = null
    ctx.edited = true
  }
  const inputRefs: string[] = []
  ctx.added.forEach(a => scanRefs(a, inputRefs))
  for (const id of inputRefs) {
    const target = pre.byId.get(id)
    if (target !== undefined && leaves(target)) throw new Skip('a new node refers to a node that the entry drops')
  }

  const expected = JSON.stringify(normEntry(ctx, s, entry))

  const check = (placeNow: any): string[] => {
    const problems: string[] = []
    const got = JSON.stringify(normLive(env, s, placeNow))
    if (got !== expected) problems.push(`the content of the place is not the content of the entry\nentry:  ${expected}\nplace:  ${got}`)
    const verify: Walk = {
      ctx, pre, named,
      visit: (name, e, base, actual) => {
        if (actual === NOACT) return
        if (actual === null || actual === undefined) {
          problems.push(`${name}: no node where the entry puts one`)
          return
        }
        if (isInst(ctx, e)) {
          if (actual !== e) problems.push(`${name}: an instance given in the entry is not the node of its place`)
        } else if (base !== null && base !== undefined) {
          if (actual !== base) problems.push(`${name}: the node ${env.api.idOf(base)} that the entry keeps (or moves here) is not the node of its place`)
        } else if (typeof e.$id === 'string') {
          if (env.api.idOf(actual) !== e.$id) problems.push(`${name}: a node born with the id ${e.$id} has the id ${env.api.idOf(actual)}`)
        } else if (pre.byId.get(env.api.idOf(actual)) === actual) {
          // no `$id` and no node in place (an empty place, or an occupant named elsewhere): a node that did not exist before
          problems.push(`${name}: a place read as empty holds the node ${env.api.idOf(actual)}, which existed before the assignment`)
        }
      },
    }
    walkPlace(verify, s, slot, entry, placeNow)
    // the order of a set (the order of the entry) and of a map (a record keeps the kept keys and appends the new ones)
    if (s.k === 'set') {
      const values: any[] = Array.isArray(entry) ? entry : entry.$set
      const want = Array.from(new Set(values))
      const now = Array.from(placeNow.values())
      if (JSON.stringify(now) !== JSON.stringify(want)) problems.push(`set order: expected ${JSON.stringify(want)}, got ${JSON.stringify(now)}`)
    }
    if (s.k === 'map') {
      const keysNow = Array.from(placeNow.keys())
      let want: string[]
      if (Array.isArray(entry.$map)) want = entry.$map.map((c: any) => c.$key)
      else {
        const given = Object.keys(entry)
        want = oldKeys.filter(k => given.includes(k)).concat(given.filter(k => !oldKeys.includes(k)))
      }
      if (JSON.stringify(keysNow) !== JSON.stringify(want)) problems.push(`map key order: expected ${JSON.stringify(want)}, got ${JSON.stringify(keysNow)}`)
    }
    return problems
  }

  stats.displacedEntries += displaced > 0 ? 1 : 0
  return { entry, edited: ctx.edited, instances: ctx.insts.size, displaced, check }
}
