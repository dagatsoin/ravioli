/**
 * Random schemas and models for the replay test.
 *
 * A schema is first drawn as plain data (SchemaSpec, JSON serializable, so a failing case can be printed and
 * replayed), then turned into Crafter types by `buildSchema`, which receives the core module as a parameter:
 * this file never imports the core.
 */
import { Rng } from './rng'

export type Prim = 'str' | 'num' | 'bool'

export type ItemSpec = { k: Prim } | { k: 'model'; name: string }

export type FieldSpec =
  | { k: Prim }
  | { k: 'model'; name: string } // required nested model (only towards a higher index, only 'plain' models)
  | { k: 'nullModel'; name: string }
  | { k: 'list'; item: ItemSpec }
  | { k: 'map'; item: ItemSpec }
  | { k: 'set'; item: Prim }
  | { k: 'frozen'; compare: 'reference' | 'content'; initial: number }
  | { k: 'opaque'; nullable: boolean }
  | { k: 'custom'; nullable: boolean }
  | { k: 'ref'; target: string; nullify: boolean }

export interface ModelSpec {
  name: string
  /** 'item' models may hold a required plain reference; they only live in lists, maps and nullable fields. */
  role: 'plain' | 'item'
  hasRequiredRef: boolean
  fields: Array<{ name: string; spec: FieldSpec }>
}

export interface SchemaSpec {
  /** models[0] is the root. */
  models: ModelSpec[]
}

// ---------------------------------------------------------------------------------------------------
// custom class and opaque factory used by every generated schema (the core is not involved)

export interface CounterState {
  n: number
}

export class Counter {
  n = 0
  private listeners = new Set<(state: CounterState) => void>()
  hydrate(state: CounterState): void {
    this.n = state.n
  }
  subscribe(listener: (state: CounterState) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  /** The internal change that signals the subscribers (Crafter among them) with the whole state. */
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

export const OPAQUE_NAME = 'Sock'
export const CUSTOM_NAME = 'Counter'

let tagCounter = 0
/** Numbers the tags again from 1: a run and its twin (oracle T10) must draw the same tags. */
export function resetOpaque(): void {
  tagCounter = 0
}
export function newOpaque(): { tag: number } {
  return { tag: ++tagCounter }
}

/** Constant JSON values assigned to frozen fields (shared references: assigning the same one is not a change). */
function deepFreeze<T>(v: T): T {
  if (v !== null && typeof v === 'object') {
    Object.freeze(v)
    for (const k of Object.keys(v as any)) deepFreeze((v as any)[k])
  }
  return v
}
export const FROZEN_POOL: any[] = [1, 'x', null, true, { a: 1 }, { a: { b: [1, 2] } }, [1, 2, 3], [], {}, { k: ['v', { z: null }] }].map(deepFreeze)

export const STRINGS = ['a', 'b', 'c', 'd']

// ---------------------------------------------------------------------------------------------------
// drawing a schema

export function genSchema(rng: Rng): SchemaSpec {
  const count = rng.range(2, 4)
  const names = Array.from({ length: count }, (_, i) => `M${i}`)
  const roles: Array<'plain' | 'item'> = names.map((_, i) => (i === 0 ? 'plain' : rng.bool(0.5) ? 'plain' : 'item'))
  const models: ModelSpec[] = names.map((name, i) => ({ name, role: roles[i], hasRequiredRef: false, fields: [] }))

  const itemFor = (): ItemSpec => {
    if (rng.bool(0.6)) return { k: 'model', name: rng.pick(names) }
    return { k: rng.pick(['str', 'num', 'bool'] as Prim[]) }
  }

  models.forEach((m, i) => {
    let n = 0
    const add = (spec: FieldSpec): void => {
      m.fields.push({ name: `f${n++}`, spec })
    }
    add({ k: 'str' })
    add({ k: 'num' })
    const higherPlain = names.filter((_, j) => j > i && roles[j] === 'plain')
    const total = rng.range(3, 7)
    for (let f = 0; f < total; f++) {
      const kind = rng.weighted<string>([
        ['prim', 3], ['model', 2], ['nullModel', 3], ['list', 5], ['map', 3], ['set', 2],
        ['frozen', 2], ['opaque', 2], ['custom', 2], ['ref', 4],
      ])
      switch (kind) {
        case 'prim':
          add({ k: rng.pick(['str', 'num', 'bool'] as Prim[]) })
          break
        case 'model':
          if (higherPlain.length > 0) add({ k: 'model', name: rng.pick(higherPlain) })
          else add({ k: 'nullModel', name: rng.pick(names) })
          break
        case 'nullModel':
          add({ k: 'nullModel', name: rng.pick(names) })
          break
        case 'list':
          add({ k: 'list', item: itemFor() })
          break
        case 'map':
          add({ k: 'map', item: itemFor() })
          break
        case 'set':
          add({ k: 'set', item: rng.pick(['str', 'num', 'bool'] as Prim[]) })
          break
        case 'frozen':
          add({ k: 'frozen', compare: rng.bool(0.7) ? 'reference' : 'content', initial: rng.int(FROZEN_POOL.length) })
          break
        case 'opaque':
          add({ k: 'opaque', nullable: rng.bool(0.4) })
          break
        case 'custom':
          add({ k: 'custom', nullable: rng.bool(0.4) })
          break
        case 'ref': {
          const nullify = roles[i] === 'plain' ? true : rng.bool(0.5)
          add({ k: 'ref', target: rng.pick(names), nullify })
          if (!nullify) m.hasRequiredRef = true
          break
        }
      }
    }
  })
  return { models }
}

export function modelOf(schema: SchemaSpec, name: string): ModelSpec {
  const m = schema.models.find(x => x.name === name)
  if (!m) throw new Error(`unknown model ${name}`)
  return m
}

// ---------------------------------------------------------------------------------------------------
// building the Crafter types (the core module is passed in)

export function buildSchema(schema: SchemaSpec, api: any): { types: Record<string, any>; root: any } {
  const types: Record<string, any> = {}
  const lazy = (name: string): any => api.lazy(() => types[name])
  const prim = (k: Prim): any => api[k]
  const item = (it: ItemSpec): any => (it.k === 'model' ? lazy(it.name) : prim(it.k))

  const fieldType = (f: FieldSpec): any => {
    switch (f.k) {
      case 'str': case 'num': case 'bool': return prim(f.k)
      case 'model': return types[f.name]
      case 'nullModel': return api.nullable(lazy(f.name))
      case 'list': return api.list(item(f.item))
      case 'map': return api.map(item(f.item))
      case 'set': return api.set(prim(f.item))
      case 'frozen': return api.frozen(FROZEN_POOL[f.initial], { compare: f.compare })
      case 'opaque': {
        const t = api.opaque(OPAQUE_NAME, () => newOpaque())
        return f.nullable ? api.nullable(t) : t
      }
      case 'custom': {
        const t = api.custom(CUSTOM_NAME, Counter)
        return f.nullable ? api.nullable(t) : t
      }
      case 'ref':
        return f.nullify
          ? api.reference(lazy(f.target), { onDelete: 'nullify' })
          : api.reference(lazy(f.target))
    }
  }

  for (let i = schema.models.length - 1; i >= 0; i--) {
    const m = schema.models[i]
    const props: Record<string, any> = {}
    for (const f of m.fields) props[f.name] = fieldType(f.spec)
    types[m.name] = api.model(m.name, props)
  }
  return { types, root: types[schema.models[0].name] }
}

// ---------------------------------------------------------------------------------------------------
// drawing an Input (initial state, new items). `refId(modelName)` gives the id of a live target or undefined.

export class Skip extends Error {}

export function genInput(
  schema: SchemaSpec,
  name: string,
  rng: Rng,
  depth: number,
  refId: (target: string) => string | undefined,
  minimal = false,
): any {
  const m = modelOf(schema, name)
  const out: any = {}
  const primValue = (k: Prim): any => (k === 'str' ? rng.pick(STRINGS) : k === 'num' ? rng.int(5) : rng.bool())
  const item = (it: ItemSpec): any => {
    if (it.k !== 'model') return primValue(it.k)
    return genInput(schema, it.name, rng, depth + 1, refId, minimal)
  }
  const canItem = (it: ItemSpec): boolean => it.k !== 'model' || !modelOf(schema, it.name).hasRequiredRef || !!anyRef(it.name)
  const anyRef = (model: string): boolean => {
    const mm = modelOf(schema, model)
    return mm.fields.every(f => f.spec.k !== 'ref' || f.spec.nullify || refId(f.spec.target) !== undefined)
  }

  for (const f of m.fields) {
    const s = f.spec
    switch (s.k) {
      case 'str': case 'num': case 'bool':
        out[f.name] = primValue(s.k)
        break
      case 'model':
        out[f.name] = genInput(schema, s.name, rng, depth + 1, refId, minimal)
        break
      case 'nullModel':
        if (!minimal && depth < 2 && canItem({ k: 'model', name: s.name }) && rng.bool(0.4)) out[f.name] = genInput(schema, s.name, rng, depth + 1, refId, minimal)
        break
      case 'list':
        if (!minimal && depth < 3 && canItem(s.item)) out[f.name] = Array.from({ length: rng.int(4) }, () => item(s.item))
        break
      case 'map':
        if (!minimal && depth < 3 && canItem(s.item)) {
          const o: any = {}
          for (let i = 0; i < rng.int(4); i++) o[`k${i}`] = item(s.item)
          out[f.name] = o
        }
        break
      case 'set':
        if (!minimal) out[f.name] = Array.from(new Set(Array.from({ length: rng.int(4) }, () => primValue(s.item))))
        break
      case 'frozen':
        if (!minimal && rng.bool(0.3)) out[f.name] = FROZEN_POOL[rng.int(FROZEN_POOL.length)]
        break
      case 'opaque':
        break // never in Input
      case 'custom':
        if (!s.nullable || (!minimal && rng.bool(0.5))) out[f.name] = { $custom: CUSTOM_NAME, state: { n: rng.int(5) } }
        break
      case 'ref': {
        if (s.nullify) break
        const id = refId(s.target)
        if (id === undefined) throw new Skip(`no live ${s.target} to reference`)
        out[f.name] = { $ref: id }
        break
      }
    }
  }
  return out
}

/** Turns a user snapshot of a model into an Input (drops the opaque markers, which are not accepted in an Input). */
export function snapshotToInput(schema: SchemaSpec, name: string, snap: any): any {
  const m = modelOf(schema, name)
  const out: any = {}
  const item = (it: ItemSpec, v: any): any => (it.k === 'model' ? snapshotToInput(schema, it.name, v) : v)
  for (const f of m.fields) {
    const s = f.spec
    const v = snap[f.name]
    if (v === undefined) continue // tolerant: a partial snapshot gives a partial Input
    switch (s.k) {
      case 'str': case 'num': case 'bool': case 'frozen': case 'set': case 'custom': case 'ref':
        if (v !== null) out[f.name] = v
        break
      case 'model':
        // A required model field vacated by a move reads null until the commit (spec/API.md section 4, choice 32):
        // no valid copy can be built from it.
        if (v === null) throw new Skip('a required field is vacated inside the step')
        out[f.name] = snapshotToInput(schema, s.name, v)
        break
      case 'nullModel': if (v !== null) out[f.name] = snapshotToInput(schema, s.name, v); break
      case 'list': out[f.name] = (v as any[]).map(x => item(s.item, x)); break
      case 'map': {
        const o: any = {}
        for (const k of Object.keys(v)) o[k] = item(s.item, v[k])
        out[f.name] = o
        break
      }
      case 'opaque': break
    }
  }
  return out
}
