/**
 * Executor and checker of the random replay. It drives the core only through the public API passed in `api`
 * (see spec/API.md) and never imports it.
 *
 * Checks (point 6 of "First piece of code" in the plan, plus the review corrections):
 *  - every operation is checked against its expected effect right after it ran, inside the step
 *    (postconditions: a core whose mutators do nothing, or do the wrong thing, fails here);
 *  - the batch replayed on the previous state gives the new state (reference applier, strict about identities);
 *  - the inverse batch gives the previous state back;
 *  - a step is refused if and only if its final state calls for it, and with the expected code: the function threw
 *    (that very error, also one that a nested transaction let out), the root is doomed (TRANSACTION_DOOMED; a nested failure
 *    that the function caught refuses nothing: the nested transaction is undone alone), a required model field is empty (REQUIRED_SLOT_VACATED),
 *    a published non-nullify reference points at an unpublished node (DANGLING_REFERENCE); nothing else may refuse;
 *  - a refused step emits nothing and keeps state, user snapshot, identities (models, custom objects) and the
 *    agreement between a custom object and its known state;
 *  - an unchanged step emits nothing (and a changed one emits a batch);
 *  - autoruns run at most once per accepted step, only if what they read changed (leaves, lists, order channel,
 *    computed values), never on a refused step; the same holds for autoruns living on the replica;
 *  - computed values: always equal to what they would compute now (also inside a step), at most one run at the
 *    commit, nothing recomputed after a rollback;
 *  - opaque fields are out of the fingerprint (identity tags are only used for the "unchanged" test);
 *  - a replica fed with the batches stays equal, and keeps the identity of every instance that survives a batch
 *    (id to instance table compared before and after); a local step on a replica is refused;
 *  - ids are unique within a root step (deterministic ids, spec section 6 "Ids": a refused step leaves no trace and a later
 *    step may mint the same ids again; a clash with a live id is caught by the duplicate-id scan); references
 *    resolve; dead instances throw.
 *
 * With the case flag `transactions` (generator option `transactions`, spec/API.md section 4, "Transactions and nesting",
 * choice 58) the nested operations carry their end (without it, `nested` is a nested transaction that keeps or throws, caught
 * by the replay; the executor always runs `transaction`, `step` is gone):
 *  - `nestedTx` ends by `keep`, `refuse` (returns `refuse(reason)`), `throw` or `doom` (an invalid write caught inside, then a
 *    normal return); the enclosing function catches the error it lets out, or not; nests to depth 3; `badWrite` is an
 *    invalid write caught inside the transaction that is open (it dooms that one);
 *  - a reference copy of the state is taken at each open and compared with the state read inside the root right after the
 *    nested call, whenever the nested transaction was abandoned (T8, T9); what it returns or throws is checked (T2, T5,
 *    T13 to T15); instances it created are dead at once and their ids are given back (T19, T20); the autoruns it created
 *    never run (T18); computed values read after an abandon are exact (T17);
 *  - a root transaction is refused if and only if its function threw (that very error: also an error left uncaught by a
 *    nested transaction), the root itself is doomed (TRANSACTION_DOOMED), or its net result breaks a commit check;
 *  - oracle T10: `runCase` runs the case a second time with the abandoned nested operations taken out of the accepted
 *    steps and compares, step by step, the state, the ids, the batch with its inverse and the number of runs of every
 *    autorun (never the number of runs of a computed value).
 * With the case flag `netChange` (generator option `netChange`, choice 66 as amended on 2026-12-20, lot C66a):
 *  - `readNet` reads `container.hasNetChange()` at a random point (nested transactions included), and the executor reads it as the
 *    last act of every root function; when the commit succeeds the last read is `true` exactly when `batchId` moved, and the
 *    subscriber received one batch exactly then (NC4, both ways);
 *  - `refBorn` gives a `nullify` reference (null or not) a node created in the same root transaction, never attached, attached then
 *    removed, or kept: the family where the commit writes a null (NC1); `deleteTarget` removes such kept nodes later;
 *  - the same case is run again without any read (NC5): states, ids, batches with their inverse and wake-ups must be the same;
 *  - the run counts (`ReplayStats.nullifyOutOfTree`) the root transactions that commit with a last read `false` while a nullify
 *    reference of a node in the tree pointed, at that read, at a node out of the tree: the replay test fails when it is 0.
 * Not generated, for want of a contract: an `autorunDispose` inside a nested transaction (what an abandon does to it is not
 * specified).
 */
import { applyPatches, fingerprint, fullPrint, toUserSnapshot } from './applier'
import { EntryEnv, normModelLive, placesOf, planEntry } from './entries'
import { Case, Op, TxEnd } from './ops'
import { Rng } from './rng'
import {
  buildSchema, Counter, FROZEN_POOL, genInput, ItemSpec, modelOf, ModelSpec, newOpaque, Prim, resetOpaque, SchemaSpec,
  Skip, snapshotToInput, STRINGS,
} from './schema'

// ---------------------------------------------------------------------------------------------------
// live state walk

export interface Slot {
  kind: 'list' | 'map' | 'null' | 'req'
  owner: any
  field: string
  coll?: any
  target: string
}
export interface ModelNode {
  inst: any
  spec: ModelSpec
  via: Slot | null
}
export interface Collected {
  models: ModelNode[]
  slots: Slot[]
  lists: Array<{ coll: any; item: ItemSpec; owner: any; field: string }>
  maps: Array<{ coll: any; item: ItemSpec; owner: any; field: string }>
  sets: Array<{ coll: any; item: Prim; owner: any; field: string }>
  /** required model fields of a published model that are empty right now */
  vacated: Slot[]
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
        // a required field vacated by a move reads as null inside the step (spec/API.md section 4): the commit refuses
        if (v === null || v === undefined) out.vacated.push(slot)
        else walk(schema, v, modelOf(schema, s.name), slot, out)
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

export function collect(schema: SchemaSpec, root: any): Collected {
  const out: Collected = { models: [], slots: [], lists: [], maps: [], sets: [], vacated: [] }
  walk(schema, root, schema.models[0], null, out)
  return out
}

export function subtreeOf(schema: SchemaSpec, node: ModelNode): Set<any> {
  const out: Collected = { models: [], slots: [], lists: [], maps: [], sets: [], vacated: [] }
  walk(schema, node.inst, node.spec, null, out)
  return new Set(out.models.map(m => m.inst))
}

// ---------------------------------------------------------------------------------------------------
// small helpers

/** The numbering of `identityOf` depends on the order in which objects are met: it starts again at each run, so that a
 *  run and its twin (oracle T10) number what they print the same way. */
let identities = new WeakMap<object, number>()
let identityCounter = 0
const resetIdentities = (): void => {
  identities = new WeakMap()
  identityCounter = 0
}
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
const describeList = (arr: any[]): string => `[${arr.map(x => identityOf(x)).join(', ')}]`

function primValue(k: Prim, n: number): any {
  return k === 'str' ? STRINGS[n % STRINGS.length] : k === 'num' ? n % 5 : n % 2 === 0
}

/**
 * Collects the node ids and the references of a wire form. A list cell `{ $id, value: { $id } }` of a model item
 * has the id of its item (spec/API.md section 6): the cell is not a second node, so its id is not counted. A cell
 * whose id differs from the id of its value is reported in `problems`.
 */
export function scanWire(wire: any, ids: string[], refs: string[], problems: string[] = []): void {
  if (Array.isArray(wire)) {
    wire.forEach(x => scanWire(x, ids, refs, problems))
  } else if (wire !== null && typeof wire === 'object') {
    const keys = Object.keys(wire)
    if (keys.length === 1 && keys[0] === '$ref') {
      refs.push(wire.$ref)
      return
    }
    const v = wire.value
    const isModelCell = typeof wire.$id === 'string' && v !== null && typeof v === 'object' && typeof v.$id === 'string'
    if (isModelCell && v.$id !== wire.$id) {
      problems.push(`cell id ${wire.$id} differs from the id of its value ${v.$id}`)
    }
    if (typeof wire.$id === 'string' && !(isModelCell && v.$id === wire.$id)) ids.push(wire.$id)
    for (const k of keys) if (k !== '$custom' && k !== 'state') scanWire(wire[k], ids, refs, problems)
  }
}

// ---------------------------------------------------------------------------------------------------
// autorun read plans

/**
 * What an autorun reads, as a string. It is also the expectation: an autorun must run exactly when this string
 * changes. Lists are read three ways: by length, by position, and by iteration (the order channel: ids of the
 * elements for a list of models, so a leaf write inside an element never changes the string).
 */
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
      // a reader of a custom field sees the known state (spec/API.md, section 5): the signal wakes it, the identity
      // of the object does not count. The agreement between the object and its known state is checked elsewhere.
      out.push(v === null ? null : v.n)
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
      if (v === null || v === undefined) {
        out.push('null')
        break
      }
      node = v
      target = s.k === 'ref' ? s.target : s.name
    } else if (s.k === 'list') {
      const mode = next() % 4
      if (mode === 0 || mode === 1) {
        // the order channel: iteration, by toArray() or by for...of
        const items: any[] = mode === 0 ? v.toArray() : Array.from(v as Iterable<any>)
        out.push(items.map(x => (s.item.k === 'model' ? api.idOf(x) : x)))
        break
      }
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
  /** plan read through a computed value (null: the autorun reads no computed) */
  cints: number[]
  comp: { get(): string } | null
  /** number of runs of the computed function */
  evals: number
  /** reads of the computed made by the replay inside the current step */
  inStepReads: number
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

/** What happened to the steps of one or several runs: the replay test asks for a minimal share of accepted steps. */
export interface ReplayStats {
  steps: number
  accepted: number
  /** accepted steps that emitted a batch */
  batches: number
  /** refusals, by the error that was expected and received: a code, or 'boom' for the thrown error of the step */
  refused: Record<string, number>
  /** `reorder` patches seen in the delivered batches (spec/API.md section 6, choice 52) */
  reorders: number
  /** entries assigned by the operation `assignEntry` (choice 55), and the ones that were exactly the content of their place */
  entries: number
  uneditedEntries: number
  /** instances assigned by the operation `assignInstance` (choice 62; `instanceAssign` only) */
  instances?: number
  /** nested transactions abandoned (`transactions` only), by what ended them: refuse, throw, doomed, escape (an error of an inner level) */
  abandoned: Record<string, number>
  /** nested transactions kept (`transactions` only) */
  kept: number
  /** `netChange` only (choice 66): the last reads of committed root transactions, by answer */
  lastReads: { true: number; false: number }
  /** `netChange` only: `nullify` references given a node created in the root transaction (operation `refBorn`) */
  bornRefs: number
  /** `netChange` only: root transactions that commit with a last read `false` while a `nullify` reference of a node in the
   * tree pointed, at that read, at a node out of the tree (the case of the amendment; 0 over the seeds: the postcondition is vacuous) */
  nullifyOutOfTree: number
}

export const newStats = (): ReplayStats => ({
  steps: 0, accepted: 0, batches: 0, refused: {}, reorders: 0, entries: 0, uneditedEntries: 0, abandoned: {}, kept: 0,
  lastReads: { true: 0, false: 0 }, bornRefs: 0, nullifyOutOfTree: 0,
})

/** What a run saw, step by step: the oracle T10 compares two of them. */
export interface RunTrace {
  steps: Array<{ accepted: boolean; state: string; ids: string; batch: string; runs: number[] }>
  /** per step, the paths of the nested operations that were abandoned */
  abandoned: Array<Set<string>>
}

const newTrace = (): RunTrace => ({ steps: [], abandoned: [] })

/** The case without the nested operations that were abandoned in its accepted steps (the refused steps are left as they are). */
function withoutAbandoned(c: Case, trace: RunTrace): Case {
  const steps = c.steps.map((s, si) => {
    const gone = trace.abandoned[si]
    if (!trace.steps[si].accepted || gone === undefined || gone.size === 0) return s
    const strip = (ops: Op[], prefix: string): Op[] =>
      ops.flatMap((o, i) => {
        const path = `${prefix}/${i}`
        if (gone.has(path)) return []
        return o.ops ? [{ ...o, ops: strip(o.ops, path) }] : [o]
      })
    return { ...s, ops: strip(s.ops, String(si)) }
  })
  return { ...c, steps }
}

export function runCase(c: Case, api: any, stats?: ReplayStats): string | null {
  const first = newTrace()
  let failure: string | null
  try {
    failure = run(c, api, stats, first)
  } catch (e: any) {
    return `unexpected exception outside the checks: ${e && e.stack ? e.stack : e}`
  }
  if (failure !== null) return failure
  if (c.netChange === true) {
    // the reads change nothing (NC5): the same case without any read gives the same states, ids, batches and wake-ups
    const bare = newTrace()
    try {
      const other = run(c, api, undefined, bare, false)
      if (other !== null) return `the case without the hasNetChange reads fails: ${other}`
    } catch (e: any) {
      return `unexpected exception outside the checks, in the case without the reads: ${e && e.stack ? e.stack : e}`
    }
    if (first.steps.length !== bare.steps.length) return `NC5: ${first.steps.length} steps, then ${bare.steps.length} without the reads`
    for (let i = 0; i < first.steps.length; i++) {
      const a = first.steps[i]
      const b = bare.steps[i]
      if (a.accepted !== b.accepted) return `NC5, step ${i}: accepted ${a.accepted}, then ${b.accepted} without the reads`
      if (a.state !== b.state) return `NC5, step ${i}: the state differs without the reads`
      if (a.ids !== b.ids) return `NC5, step ${i}: the ids differ without the reads\nwith:    ${a.ids}\nwithout: ${b.ids}`
      if (a.batch !== b.batch) return `NC5, step ${i}: the batch or its inverse differs without the reads\nwith:    ${a.batch}\nwithout: ${b.batch}`
      if (JSON.stringify(a.runs) !== JSON.stringify(b.runs)) return `NC5, step ${i}: the wake-ups differ without the reads (${JSON.stringify(a.runs)} against ${JSON.stringify(b.runs)})`
    }
  }
  if (c.transactions !== true) return null
  // oracle T10: the same case without its abandoned nested transactions gives the same everything
  const second = newTrace()
  const twin = withoutAbandoned(c, first)
  try {
    const other = run(twin, api, undefined, second)
    if (other !== null) return `the case without its abandoned nested operations (oracle T10) fails: ${other}`
  } catch (e: any) {
    return `unexpected exception outside the checks, in the case without its abandoned nested operations: ${e && e.stack ? e.stack : e}`
  }
  if (first.steps.length !== second.steps.length) return `oracle T10: ${first.steps.length} steps, then ${second.steps.length} without the abandoned operations`
  for (let i = 0; i < first.steps.length; i++) {
    const a = first.steps[i]
    const b = second.steps[i]
    if (a.accepted !== b.accepted) return `oracle T10, step ${i}: accepted ${a.accepted}, then ${b.accepted} without the abandoned operations`
    if (a.state !== b.state) return `oracle T10, step ${i}: the state differs without the abandoned operations`
    if (a.ids !== b.ids) return `oracle T10, step ${i}: the ids differ without the abandoned operations\nwith:    ${a.ids}\nwithout: ${b.ids}`
    if (a.batch !== b.batch) return `oracle T10, step ${i}: the batch or its inverse differs without the abandoned operations\nwith:    ${a.batch}\nwithout: ${b.batch}`
    if (JSON.stringify(a.runs) !== JSON.stringify(b.runs)) return `oracle T10, step ${i}: the wake-ups differ without the abandoned operations (${JSON.stringify(a.runs)} against ${JSON.stringify(b.runs)})`
  }
  return null
}

/** The refusal that the commit must raise, read from the live state at the end of the step function (null: none). */
function predictCommit(schema: SchemaSpec, root: any): string[] | null {
  const col = collect(schema, root)
  const codes: string[] = []
  if (col.vacated.length > 0) codes.push('REQUIRED_SLOT_VACATED')
  const published = new Set(col.models.map(m => m.inst))
  const dangling = col.models.some(m =>
    m.spec.fields.some(f => {
      if (f.spec.k !== 'ref' || f.spec.nullify) return false // a nullify reference becomes null: an ordinary write
      const target = m.inst[f.name]
      return target !== null && target !== undefined && !published.has(target)
    }),
  )
  if (dangling) codes.push('DANGLING_REFERENCE')
  return codes.length > 0 ? codes : null
}

/** `reads` false: the case of the option `netChange` is run without any `hasNetChange()` read (the writes of `refBorn` stay). */
function run(c: Case, api: any, stats?: ReplayStats, trace?: RunTrace, reads = true): string | null {
  const net = c.netChange === true && reads
  resetOpaque()
  resetIdentities()
  const schema = c.schema
  const { types, root: rootType } = buildSchema(schema, api)
  const input = genInput(schema, schema.models[0].name, new Rng(c.init), 0, () => undefined)
  const primary = api.createContainer(rootType, { input, origin: 'p', inverse: true })
  const replica = api.createContainer(rootType, { hydration: clone(primary.getHydration()), origin: 'r' })

  const batches: any[] = []
  primary.subscribe((b: any) => batches.push(b))

  const autoruns: AutorunRecord[] = []
  const twins: AutorunRecord[] = [] // autoruns living on the replica
  const graveyard: any[] = []
  const failures: string[] = []
  const minted = new Set<string>()

  // case flag `transactions`: the nesting rule of choice 58 (see the header)
  const tx = c.transactions === true
  const open = <R>(host: any, fn: () => R): R => host.transaction(fn)
  interface Level {
    /** a write failed and was caught inside it: it cannot be kept (T14) */
    doomed: boolean
    /** the instances created in it, and in the levels it kept (their ids go back to the pool when it is abandoned) */
    born: Array<{ inst: any; id: string }>
  }
  let levels: Level[] = [{ doomed: false, born: [] }] // levels[0] is the root transaction
  /** autoruns created in an abandoned nested transaction: they must never run */
  const ghosts: AutorunRecord[] = []
  let abandons = 0 // abandoned nested transactions of the current root step
  let abandonedNow = new Set<string>() // their paths
  let rootEscape: any = null // the error that left the function of the current root transaction

  // any container may run a local step (decision of Daniel, fifth set): an empty one changes nothing
  open(replica, () => undefined)
  if (replica.batchId !== primary.batchId) return 'an empty local step on a replica moved its batch number'

  const planOf = (host: any, rec: AutorunRecord): string =>
    `${readPlan(schema, api, host.root, rec.ints)}|${rec.comp ? readPlan(schema, api, host.root, rec.cints) : ''}`

  const makeRecord = (seed: number, inStep: boolean, host: any): AutorunRecord => {
    const rng = new Rng(seed)
    const rec: AutorunRecord = {
      ints: Array.from({ length: 12 }, () => rng.int(1000000)),
      cints: Array.from({ length: 12 }, () => rng.int(1000000)),
      comp: null, evals: 0, inStepReads: 0,
      runs: 0, last: null, disposed: false, fresh: inStep, error: null, dispose: () => undefined,
    }
    if (rng.bool(0.5)) {
      rec.comp = host.computed(() => {
        rec.evals++
        return readPlan(schema, api, host.root, rec.cints)
      })
    }
    rec.dispose = host.autorun(() => {
      rec.runs++
      try {
        rec.last = `${readPlan(schema, api, host.root, rec.ints)}|${rec.comp ? rec.comp.get() : ''}`
      } catch (e) {
        rec.error = e
        rec.last = 'ERROR'
      }
    })
    return rec
  }

  const createAutorun = (seed: number, inStep: boolean): void => {
    const rec = makeRecord(seed, inStep, primary)
    autoruns.push(rec)
    if (inStep && rec.runs !== 0) failures.push('an autorun created inside a step ran before the commit')
    if (!inStep && rec.runs !== 1) failures.push(`an autorun created outside a step must run once at once, ran ${rec.runs} times`)
    if (!inStep) {
      // the same autorun on the replica
      const twin = makeRecord(seed, false, replica)
      twins.push(twin)
      if (twin.runs !== 1) failures.push(`an autorun created on the replica must run once at once, ran ${twin.runs} times`)
    }
  }

  const snapshotState = (): {
    wire: any; print: string; idPrint: string; col: Collected; ids: Map<any, string>; batch: number; problems: string[]
  } => {
    const col = collect(schema, primary.root)
    const hyd = primary.getHydration()
    const problems: string[] = []
    const tags = col.models.map(m =>
      m.spec.fields.map(f => {
        const v = m.inst[f.name]
        if (f.spec.k === 'opaque') return v === null ? null : v.tag
        if (f.spec.k === 'frozen' && f.spec.compare === 'reference') return identityOf(v)
        return 0
      }),
    )
    // identity of the custom objects and what they hold: restored by a rollback, in agreement with the known state
    const idTags = col.models.map(m =>
      m.spec.fields.map(f => {
        if (f.spec.k !== 'custom') return 0
        const v = m.inst[f.name]
        const known = api.getSnapshot(m.inst)[f.name]
        if (v === null) {
          if (known !== null) problems.push('a null custom field has a known state')
          return null
        }
        if (known === null || known.state.n !== v.n) problems.push(`a custom object holds n=${v.n} but its known state is ${JSON.stringify(known)}`)
        return [identityOf(v), v.n]
      }),
    )
    const ids = new Map<any, string>()
    col.models.forEach(m => ids.set(m.inst, api.idOf(m.inst)))
    return {
      wire: clone(hyd.state), print: fullPrint(hyd.state) + JSON.stringify(tags), idPrint: JSON.stringify(idTags), col, ids, batch: hyd.batch, problems,
    }
  }

  /** id to instance table of the replica, by walking its live tree */
  const replicaTable = (): Map<string, any> => {
    const table = new Map<string, any>()
    for (const m of collect(schema, replica.root).models) table.set(api.idOf(m.inst), m.inst)
    return table
  }

  // ----- operations ------------------------------------------------------------------------------
  const refIdFor = (col: Collected, n: number) => (target: string): string | undefined => {
    const m = pickBy(col.models.filter(x => x.spec.name === target), n)
    return m ? api.idOf(m.inst) : undefined
  }
  const make = (col: Collected, name: string, rng: Rng, minimal = false): any => {
    const x = primary.create(types[name], genInput(schema, name, rng, 1, refIdFor(col, rng.int(1000)), minimal))
    const id = api.idOf(x)
    if (minted.has(id)) failures.push(`id ${id} was minted twice in one root step (the creation rank must be unique)`)
    minted.add(id)
    levels[levels.length - 1].born.push({ inst: x, id })
    return x
  }
  const makeItem = (col: Collected, it: ItemSpec, rng: Rng, n: number): any =>
    it.k === 'model' ? make(col, it.name, rng) : primValue(it.k, n)
  const rngOf = (op: Op): Rng => new Rng((op.a * 31 + op.b * 17 + op.c) >>> 0)

  // postconditions
  const check = (ok: boolean, message: string): void => {
    if (!ok) failures.push(message)
  }
  const sameArray = (what: string, actual: any[], expected: any[]): void => {
    const ok = actual.length === expected.length && actual.every((x, i) => Object.is(x, expected[i]))
    if (!ok) failures.push(`${what}: expected ${describeList(expected)}, got ${describeList(actual)}`)
  }
  const sameKeys = (what: string, coll: any, expected: string[]): void => {
    const keys = Array.from(coll.keys()) as string[]
    if (keys.join('|') !== expected.join('|')) failures.push(`${what}: expected keys [${expected}], got [${keys}]`)
  }

  const runOp = (op: Op, path: string): void => {
    const col = collect(schema, primary.root)
    const rng = rngOf(op)
    try {
      runOpInner(op, col, rng, path)
    } catch (e) {
      if (e instanceof Skip) return
      throw e
    }
  }

  const runOpInner = (op: Op, col: Collected, rng: Rng, path: string): void => {
    switch (op.k) {
      case 'setPrim': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'str' || f.spec.k === 'num' || f.spec.k === 'bool').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const v = primValue(t.f.spec.k as Prim, op.b)
        t.m.inst[t.f.name] = v
        check(t.m.inst[t.f.name] === v, `setPrim: field ${t.f.name} holds ${t.m.inst[t.f.name]}, expected ${v}`)
        break
      }
      case 'setNullModel': {
        const s = pickBy(col.slots.filter(x => x.kind === 'null'), op.a)
        if (!s) break
        const v = op.b % 3 === 0 ? null : make(col, s.target, rng)
        s.owner[s.field] = v
        check(s.owner[s.field] === v, `setNullModel: field ${s.field} does not hold what was assigned`)
        break
      }
      case 'setFrozen': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'frozen').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const pooled = FROZEN_POOL[op.b % FROZEN_POOL.length]
        const byContent = (t.f.spec as any).compare === 'content'
        const v = byContent ? clone(pooled) : pooled
        t.m.inst[t.f.name] = v
        const now = t.m.inst[t.f.name]
        check(byContent ? JSON.stringify(now) === JSON.stringify(pooled) : Object.is(now, pooled), `setFrozen: field ${t.f.name} does not hold the assigned value`)
        break
      }
      case 'setOpaque': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'opaque').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const nullable = (t.f.spec as any).nullable
        const v = op.b % 4
        const value = v === 0 ? t.m.inst[t.f.name] : v === 1 && nullable ? null : newOpaque()
        t.m.inst[t.f.name] = value
        check(t.m.inst[t.f.name] === value, `setOpaque: field ${t.f.name} does not hold the assigned object`)
        break
      }
      case 'signalCustom': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'custom' && m.inst[f.name] !== null).map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const n = op.b % 5
        t.m.inst[t.f.name].set(n)
        const known = api.getSnapshot(t.m.inst)[t.f.name]
        check(known !== null && known.state.n === n, `signalCustom: the known state is ${JSON.stringify(known)}, expected n=${n}`)
        break
      }
      case 'replaceCustom': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'custom').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        if ((t.f.spec as any).nullable && op.c % 4 === 0) {
          t.m.inst[t.f.name] = null
          check(t.m.inst[t.f.name] === null && api.getSnapshot(t.m.inst)[t.f.name] === null, 'replaceCustom: the field is not null')
        } else {
          const o = new Counter()
          t.m.inst[t.f.name] = o
          o.set(op.b % 5)
          const known = api.getSnapshot(t.m.inst)[t.f.name]
          check(t.m.inst[t.f.name] === o, 'replaceCustom: the field does not hold the new object')
          check(known !== null && known.state.n === o.n, `replaceCustom: the known state is ${JSON.stringify(known)}, expected n=${o.n}`)
        }
        break
      }
      case 'listPush': case 'listInsert': {
        const l = pickBy(col.lists, op.a)
        if (!l) break
        const x = makeItem(col, l.item, rng, op.b)
        const was = l.coll.toArray()
        const expected = was.slice()
        if (op.k === 'listPush') {
          const n = l.coll.push(x)
          expected.push(x)
          check(n === expected.length, `listPush: push returned ${n}, expected ${expected.length}`)
        } else {
          const at = op.c % (l.coll.length + 1)
          l.coll.insert(at, x)
          expected.splice(at, 0, x)
        }
        sameArray(op.k, l.coll.toArray(), expected)
        check(l.coll.length === expected.length, `${op.k}: length ${l.coll.length}, expected ${expected.length}`)
        break
      }
      case 'listRemove': {
        const l = pickBy(col.lists.filter(x => x.coll.length > 0), op.a)
        if (!l) break
        const was = l.coll.toArray()
        const v = op.c % 8
        const expected = was.slice()
        if (v === 0) {
          l.coll.clear()
          expected.length = 0
        } else if (v < 3) {
          const got = l.coll.pop()
          check(Object.is(got, was[was.length - 1]), 'listRemove: pop returned the wrong element')
          expected.pop()
        } else if (v < 5) {
          const got = l.coll.shift()
          check(Object.is(got, was[0]), 'listRemove: shift returned the wrong element')
          expected.shift()
        } else {
          const at = op.b % l.coll.length
          const got = l.coll.splice(at, 1)
          sameArray('listRemove: splice returned', got, [was[at]])
          expected.splice(at, 1)
        }
        sameArray('listRemove', l.coll.toArray(), expected)
        check(l.coll.length === expected.length, `listRemove: length ${l.coll.length}, expected ${expected.length}`)
        break
      }
      case 'listMove': case 'listSwap': {
        const l = pickBy(col.lists.filter(x => x.coll.length > 1), op.a)
        if (!l) break
        const i = op.b % l.coll.length
        const j = op.c % l.coll.length
        const expected = l.coll.toArray()
        if (op.k === 'listMove') {
          const [x] = expected.splice(i, 1)
          expected.splice(j, 0, x)
          l.coll.move(i, j)
        } else {
          const t = expected[i]
          expected[i] = expected[j]
          expected[j] = t
          l.coll.swap(i, j)
        }
        sameArray(`${op.k}(${i}, ${j})`, l.coll.toArray(), expected)
        break
      }
      case 'listReverse': {
        // reverse(): a move, same instances, same ids (spec/API.md section 5)
        const l = pickBy(col.lists.filter(x => x.coll.length > 0), op.a)
        if (!l) break
        const expected = l.coll.toArray().reverse()
        l.coll.reverse()
        sameArray('listReverse', l.coll.toArray(), expected)
        check(l.coll.length === expected.length, `listReverse: length ${l.coll.length}, expected ${expected.length}`)
        break
      }
      case 'listSort': {
        // sort(compare): stable, same instances. The key of an element is a small integer, so that there are ties.
        const l = pickBy(col.lists.filter(x => x.coll.length > 0), op.a)
        if (!l) break
        const was = l.coll.toArray()
        const keys = new Map<any, number>()
        was.forEach((x: any, i: number) => {
          if (typeof x === 'object' && x !== null) keys.set(x, (i * (op.d % 7 + 1) + op.c) % 4)
        })
        const keyOf = (x: any): number =>
          typeof x === 'number' ? Math.abs(x) % 4 : typeof x === 'string' ? x.length % 4 : typeof x === 'boolean' ? (x ? 1 : 0) : (keys.get(x) as number)
        const sign = op.b % 2 === 0 ? 1 : -1
        const compare = (x: any, y: any): number => sign * (keyOf(x) - keyOf(y))
        const expected = was.slice().sort(compare)
        l.coll.sort(compare)
        sameArray('listSort', l.coll.toArray(), expected)
        check(l.coll.length === expected.length, `listSort: length ${l.coll.length}, expected ${expected.length}`)
        break
      }
      case 'listSet': {
        const l = pickBy(col.lists.filter(x => x.coll.length > 0), op.a)
        if (!l) break
        const i = op.b % l.coll.length
        const x = makeItem(col, l.item, rng, op.c)
        const expected = l.coll.toArray()
        expected[i] = x
        l.coll.set(i, x)
        sameArray(`listSet(${i})`, l.coll.toArray(), expected)
        break
      }
      case 'listSetSame': {
        // set(i, x) with x taken from the same list is a move (plan Q3): x takes the place of the occupant, the
        // occupant is detached, the old slot of x disappears
        const l = pickBy(col.lists.filter(x => x.item.k === 'model' && x.coll.length > 1), op.a)
        if (!l) break
        const i = op.b % l.coll.length
        const j = op.c % l.coll.length
        const was = l.coll.toArray()
        const x = was[j]
        const expected = was.slice()
        if (i !== j) {
          expected[i] = x
          expected.splice(j, 1)
        }
        l.coll.set(i, x)
        sameArray(`listSetSame(${i}, at(${j}))`, l.coll.toArray(), expected)
        break
      }
      case 'replaceByCopy': {
        const m = pickBy(col.models.filter(x => x.via !== null), op.a)
        if (!m || !m.via) break
        const snap = api.getSnapshot(m.inst)
        const copy = primary.create(types[m.spec.name], snapshotToInput(schema, m.spec.name, snap))
        const id = api.idOf(copy)
        if (minted.has(id)) failures.push(`id ${id} was minted twice in one root step (the creation rank must be unique)`)
        minted.add(id)
        levels[levels.length - 1].born.push({ inst: copy, id }) // an abandon gives its rank back
        const v = m.via
        if (v.kind === 'list') {
          const at = v.coll.indexOf(m.inst)
          const was = v.coll.toArray()
          v.coll.set(at, copy)
          check(v.coll.at(at) === copy, 'replaceByCopy: the copy is not in the slot of the original')
          const expected = was.slice()
          expected[at] = copy
          sameArray(`replaceByCopy(${at}): the whole list`, v.coll.toArray(), expected)
        } else if (v.kind === 'map') {
          const entries = Array.from(v.coll.entries()) as any[]
          const entry = entries.find(([, x]) => x === m.inst)
          if (entry) {
            v.coll.set(entry[0], copy)
            check(v.coll.get(entry[0]) === copy, 'replaceByCopy: the copy is not in the slot of the original')
            sameKeys('replaceByCopy: the keys', v.coll, entries.map(([k]) => k))
            for (const [k, x] of entries) if (k !== entry[0]) check(v.coll.get(k) === x, `replaceByCopy: the value under map key ${k} changed`)
          }
        } else {
          v.owner[v.field] = copy
          check(v.owner[v.field] === copy, 'replaceByCopy: the copy is not in the slot of the original')
        }
        break
      }
      case 'assignEntry': {
        // choice 55 (spec/API.md section 5, "Assigning an entry"): plain data given at a node place is reconciled with
        // the node in place. `entries.ts` draws the entry and says what must come out; the checks run inside the step.
        const place = pickBy(placesOf(col), op.a)
        if (!place) break
        const entryRng = new Rng((op.d * 31 + op.b * 17 + 5) >>> 0)
        const env: EntryEnv = {
          schema, api,
          models: col.models.map(m => ({ inst: m.inst, spec: m.spec })),
          subtreeOf: (inst, spec) => subtreeOf(schema, { inst, spec, via: null }),
          refIdFor: target => refIdFor(col, entryRng.int(1000))(target),
        }
        const plan = planEntry(env, place, entryRng, op.c)
        const rootName = schema.models[0].name
        const printBefore = plan.edited ? '' : JSON.stringify(normModelLive(env, rootName, primary.root))
        const modelsBefore = col.models.map(m => m.inst)
        place.owner[place.field] = plan.entry
        for (const problem of plan.check(place.owner[place.field])) failures.push(`assignEntry: ${problem}`)
        if (!plan.edited) {
          // an entry that is exactly the content of its place changes nothing and creates nothing
          check(JSON.stringify(normModelLive(env, rootName, primary.root)) === printBefore, 'assignEntry: an entry that is the content of its place changed the state')
          const modelsAfter = collect(schema, primary.root).models.map(m => m.inst)
          check(modelsAfter.length === modelsBefore.length && modelsAfter.every((x, i) => x === modelsBefore[i]), 'assignEntry: an entry that is the content of its place changed the instances')
        }
        if (stats) {
          stats.entries++
          if (!plan.edited) stats.uneditedEntries++
        }
        break
      }
      case 'assignInstance': {
        // choice 62 (spec/API.md section 5, "Assigning an instance"): a created instance, equal to the occupant of a model
        // field, or with one leaf or every leaf changed, is assigned to the field and takes its place with its own id
        const m = pickBy(col.models.filter(x => x.via !== null && (x.via.kind === 'req' || x.via.kind === 'null')), op.a)
        if (!m || !m.via) break
        const snap = api.getSnapshot(m.inst)
        const copy = primary.create(types[m.spec.name], snapshotToInput(schema, m.spec.name, snap))
        const id = api.idOf(copy)
        if (minted.has(id)) failures.push(`id ${id} was minted twice in one root step (the creation rank must be unique)`)
        minted.add(id)
        levels[levels.length - 1].born.push({ inst: copy, id }) // an abandon gives its rank back
        const variant = op.b % 3
        if (variant > 0) {
          const inside: Collected = { models: [], slots: [], lists: [], maps: [], sets: [], vacated: [] }
          walk(schema, copy, m.spec, null, inside)
          const leaves: Array<{ inst: any; name: string; k: Prim }> = []
          for (const n of inside.models) {
            for (const f of n.spec.fields) if (f.spec.k === 'str' || f.spec.k === 'num' || f.spec.k === 'bool') leaves.push({ inst: n.inst, name: f.name, k: f.spec.k })
          }
          const other = (l: { inst: any; name: string; k: Prim }): any => {
            const v = l.inst[l.name]
            return l.k === 'str' ? STRINGS[(STRINGS.indexOf(v) + 1) % STRINGS.length] : l.k === 'num' ? (v + 1) % 5 : !v
          }
          const changed = variant === 1 ? [pickBy(leaves, op.c)].filter((l): l is { inst: any; name: string; k: Prim } => l !== undefined) : leaves
          for (const l of changed) l.inst[l.name] = other(l)
        }
        const v = m.via
        v.owner[v.field] = copy
        check(v.owner[v.field] === copy, 'assignInstance: the instance given is not the node of the place')
        check(api.idOf(copy) === id, 'assignInstance: the instance given lost the id of its creation')
        if (stats) stats.instances = (stats.instances ?? 0) + 1
        break
      }
      case 'moveAcross': {
        const src = pickBy(col.models.filter(x => x.via !== null), op.a)
        if (!src || !src.via) break
        const sub = subtreeOf(schema, src)
        const dests = col.slots.filter(s => s !== src.via && s.target === src.spec.name && !sub.has(s.owner) && !(s.kind === 'list' && s.coll === src.via!.coll))
        const dst = pickBy(dests, op.b)
        if (!dst) break
        const from = src.via
        const sameMap = dst.kind === 'map' && from.kind === 'map' && dst.coll === from.coll
        let key = ''
        const fromListWas: any[] | null = from.kind === 'list' ? from.coll.toArray() : null
        const fromKeysWas: string[] | null = from.kind === 'map' ? (Array.from(from.coll.keys()) as string[]) : null
        const holdersWas: string[] = from.kind === 'map' ? (Array.from(from.coll.entries()) as any[]).filter(([, x]) => x === src.inst).map(([k]) => k) : []
        if (dst.kind === 'list') {
          const was = dst.coll.toArray()
          const at = op.c % (dst.coll.length + 1)
          dst.coll.insert(at, src.inst)
          check(dst.coll.at(at) === src.inst, 'moveAcross: the moved instance is not at the insertion index')
          const expected = was.slice()
          expected.splice(at, 0, src.inst)
          sameArray(`moveAcross: destination list after insert(${at})`, dst.coll.toArray(), expected)
          check(dst.coll.length === was.length + 1, `moveAcross: destination length ${dst.coll.length}, expected ${was.length + 1}`)
        } else if (dst.kind === 'map') {
          const keysWas = Array.from(dst.coll.keys()) as string[]
          const valuesWas = new Map<string, any>(keysWas.map(k => [k, dst.coll.get(k)]))
          key = `k${op.c % 5}`
          dst.coll.set(key, src.inst)
          check(dst.coll.get(key) === src.inst, 'moveAcross: the moved instance is not under the map key')
          // set() on an existing key keeps its place, a new key goes last; inside the same map the old key then disappears
          const withKey = keysWas.includes(key) ? keysWas : keysWas.concat(key)
          sameKeys('moveAcross: destination map', dst.coll, sameMap ? withKey.filter(k => k === key || !holdersWas.includes(k)) : withKey)
          if (!sameMap) for (const k of keysWas) if (k !== key) check(dst.coll.get(k) === valuesWas.get(k), `moveAcross: the value under map key ${k} changed`)
        } else {
          dst.owner[dst.field] = src.inst
          check(dst.owner[dst.field] === src.inst, 'moveAcross: the moved instance is not in the field')
        }
        // the old slot is vacated (a required field is judged at commit, nothing to read there)
        if (from.kind === 'list' && fromListWas) {
          check(from.coll.indexOf(src.inst) === -1, 'moveAcross: the instance is still in its old list')
          sameArray('moveAcross: source list', from.coll.toArray(), fromListWas.filter(x => x !== src.inst))
        } else if (from.kind === 'map' && fromKeysWas) {
          const holders = (Array.from(from.coll.entries()) as any[]).filter(([, x]) => x === src.inst).map(([k]) => k)
          check(sameMap ? holders.length === 1 && holders[0] === key : holders.length === 0, 'moveAcross: the instance is still under its old map key')
          if (!sameMap) sameKeys('moveAcross: source map', from.coll, fromKeysWas.filter(k => !holdersWas.includes(k)))
        } else if (from.kind === 'null') {
          check(from.owner[from.field] !== src.inst, 'moveAcross: the instance is still in its old nullable field')
        }
        break
      }
      case 'addThenRemove': {
        const l = pickBy(col.lists, op.a)
        const m = pickBy(col.maps, op.b)
        if (l && op.c % 2 === 0) {
          const was = l.coll.toArray()
          l.coll.push(makeItem(col, l.item, rng, op.d))
          l.coll.pop()
          sameArray('addThenRemove (list)', l.coll.toArray(), was)
        } else if (m) {
          const key = `k${op.c % 5}`
          if (!m.coll.has(key)) {
            const was = Array.from(m.coll.keys()) as string[]
            m.coll.set(key, makeItem(col, m.item, rng, op.d))
            m.coll.delete(key)
            check(!m.coll.has(key), 'addThenRemove (map): the key is still there')
            sameKeys('addThenRemove (map)', m.coll, was)
          }
        }
        break
      }
      case 'addThenFill': {
        const l = pickBy(col.lists.filter(x => x.item.k === 'model'), op.a)
        if (!l || l.item.k !== 'model') break
        const x = make(col, l.item.name, rng, true)
        const length = l.coll.length
        l.coll.push(x)
        check(l.coll.length === length + 1 && l.coll.at(length) === x, 'addThenFill: the created element is not the last one')
        const spec = modelOf(schema, l.item.name)
        for (const f of spec.fields) {
          if (f.spec.k === 'str' || f.spec.k === 'num' || f.spec.k === 'bool') {
            const v = primValue(f.spec.k, op.b + f.name.length)
            x[f.name] = v
            check(x[f.name] === v, `addThenFill: field ${f.name} does not hold ${v}`)
          } else if (f.spec.k === 'list' && f.spec.item.k !== 'model') {
            const v = primValue(f.spec.item.k, op.c)
            const n = x[f.name].length
            x[f.name].push(v)
            check(x[f.name].length === n + 1 && x[f.name].at(n) === v, `addThenFill: ${f.name}.push did not append ${v}`)
          }
        }
        break
      }
      case 'mapSet': {
        const m = pickBy(col.maps, op.a)
        if (!m) break
        const key = `k${op.c % 5}`
        const x = makeItem(col, m.item, rng, op.b)
        const keys = Array.from(m.coll.keys()) as string[]
        const expectedKeys = keys.includes(key) ? keys : keys.concat(key)
        m.coll.set(key, x)
        check(m.coll.has(key) && m.coll.get(key) === x, `mapSet: key ${key} does not hold the assigned value`)
        check(m.coll.size === expectedKeys.length, `mapSet: size ${m.coll.size}, expected ${expectedKeys.length}`)
        sameKeys('mapSet', m.coll, expectedKeys)
        break
      }
      case 'mapDelete': {
        const m = pickBy(col.maps.filter(x => x.coll.size > 0), op.a)
        if (!m) break
        const keys = Array.from(m.coll.keys()) as string[]
        const key = keys[op.b % keys.length]
        m.coll.delete(key)
        check(!m.coll.has(key), `mapDelete: key ${key} is still there`)
        sameKeys('mapDelete', m.coll, keys.filter(k => k !== key))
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
        check(m.coll.get(key) === v, 'mapReinsert: the value changed')
        sameKeys('mapReinsert', m.coll, keys.filter(k => k !== key).concat(key))
        break
      }
      case 'setAdd': case 'setDelete': {
        const s = pickBy(col.sets, op.a)
        if (!s) break
        const v = primValue(s.item, op.b)
        const was = Array.from(s.coll) as any[]
        if (op.k === 'setAdd') {
          s.coll.add(v)
          const expected = was.includes(v) ? was : was.concat([v])
          check(s.coll.has(v), 'setAdd: the value is not in the set')
          check(JSON.stringify(Array.from(s.coll)) === JSON.stringify(expected), `setAdd: expected ${JSON.stringify(expected)}, got ${JSON.stringify(Array.from(s.coll))}`)
        } else {
          s.coll.delete(v)
          const expected = was.filter(x => x !== v)
          check(!s.coll.has(v), 'setDelete: the value is still in the set')
          check(JSON.stringify(Array.from(s.coll)) === JSON.stringify(expected), `setDelete: expected ${JSON.stringify(expected)}, got ${JSON.stringify(Array.from(s.coll))}`)
        }
        break
      }
      case 'refSet': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'ref').map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const target = pickBy(col.models.filter(x => x.spec.name === (t.f.spec as any).target), op.b)
        if (target) {
          t.m.inst[t.f.name] = target.inst
          check(t.m.inst[t.f.name] === target.inst, `refSet: reference ${t.f.name} does not resolve to the assigned target`)
        }
        break
      }
      case 'refNull': {
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'ref' && f.spec.nullify).map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (t) {
          t.m.inst[t.f.name] = null
          check(t.m.inst[t.f.name] === null, `refNull: reference ${t.f.name} is not null`)
        }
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
        if (v.kind === 'list') {
          const was = v.coll.toArray()
          const at = v.coll.indexOf(m.inst)
          v.coll.splice(at, 1)
          check(v.coll.length === was.length - 1 && v.coll.indexOf(m.inst) === -1, 'deleteTarget: the element is still in the list')
          sameArray('deleteTarget: the list', v.coll.toArray(), was.filter((_: any, i: number) => i !== at))
        } else if (v.kind === 'map') {
          const keysWas = Array.from(v.coll.keys()) as string[]
          const entry = (Array.from(v.coll.entries()) as any[]).find(([, x]) => x === m.inst)
          if (entry) {
            v.coll.delete(entry[0])
            check(!v.coll.has(entry[0]), 'deleteTarget: the key is still in the map')
            sameKeys('deleteTarget: the keys', v.coll, keysWas.filter(k => k !== entry[0]))
          }
        } else {
          v.owner[v.field] = null
          check(v.owner[v.field] === null, 'deleteTarget: the field is not null')
        }
        break
      }
      case 'readNet': {
        // a read at a random point, nested levels included (choice 66, NC1, NC5): only its type is known here, the answer is
        // judged where the commit is known (the last read of the root function)
        if (net) check(typeof primary.hasNetChange() === 'boolean', 'readNet: hasNetChange() did not return a boolean')
        break
      }
      case 'refBorn': {
        // a `nullify` reference, null or not, given a node created in this root transaction, then left out of the tree (never
        // attached, or attached and removed at once) or attached and kept: the commit writes a null for the first two (NC1, NC4)
        const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'ref' && f.spec.nullify).map(f => ({ m, f })))
        const t = pickBy(fields, op.a)
        if (!t) break
        const targetName = (t.f.spec as any).target as string
        const born = make(col, targetName, rng)
        t.m.inst[t.f.name] = born
        check(t.m.inst[t.f.name] === born, `refBorn: reference ${t.f.name} does not resolve to the node created in the step`)
        if (stats) stats.bornRefs++
        const fate = op.b % 3
        const place = pickBy(col.slots.filter(s => (s.kind === 'list' || s.kind === 'map') && s.target === targetName), op.c)
        if (fate === 0 || !place) break // never attached
        if (place.kind === 'list') {
          place.coll.push(born)
          check(place.coll.at(place.coll.length - 1) === born, 'refBorn: the node is not at the end of the list')
          if (fate === 1) place.coll.pop()
        } else {
          const key = `b${op.d % 3}`
          place.coll.set(key, born)
          check(place.coll.get(key) === born, 'refBorn: the node is not under its key')
          if (fate === 1) place.coll.delete(key)
        }
        break
      }
      case 'nestedTx': {
        if (!tx) failures.push('nestedTx: the case does not carry the flag `transactions`')
        else runTx(op, path, op.end || 'keep', op.catches !== false)
        break
      }
      case 'badWrite': {
        if (!tx) failures.push('badWrite: the case does not carry the flag `transactions`')
        else badWrite(op)
        break
      }
      case 'nested': {
        // the nested step of the first pieces, under the nesting rule (choice 58): a nested transaction that ends by
        // throwing is undone alone and the replay catches the error, so the root goes on; one that ends by keeping is kept
        runTx(op, path, op.throws ? 'throw' : 'keep', true)
        break
      }
      case 'autorunCreate': {
        if (autoruns.length < 6) createAutorun(op.a, true)
        break
      }
      case 'autorunDispose': {
        // what an abandon does to a disposal made inside a nested transaction is not specified: not exercised there
        if (levels.length > 1) break
        const a = pickBy(autoruns.filter(x => !x.disposed), op.a)
        if (a) {
          a.dispose()
          a.disposed = true
        }
        break
      }
      case 'readComputed': {
        // a read inside the step sees the state of the step
        const a = pickBy(autoruns.filter(x => x.comp !== null), op.a)
        if (!a || !a.comp) break
        a.inStepReads++
        const got = a.comp.get()
        const want = readPlan(schema, api, primary.root, a.cints)
        check(got === want, `readComputed: a computed read inside the step returned ${got}, expected ${want}`)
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

  const runOps = (ops: Op[], throwAfter: number | null, prefix: string): void => {
    for (let i = 0; i < ops.length; i++) {
      if (throwAfter === i) throw new Error('boom')
      runOp(ops[i], `${prefix}/${i}`)
    }
    if (throwAfter !== null && throwAfter >= ops.length) throw new Error('boom')
  }

  // ----- nested transactions (case flag `transactions`) ------------------------------------------
  /** An invalid write, caught on the spot: it dooms the transaction that is open (T14). False when the schema has no primitive field. */
  const badWrite = (op: Op): boolean => {
    const col = collect(schema, primary.root)
    const fields = col.models.flatMap(m => m.spec.fields.filter(f => f.spec.k === 'str' || f.spec.k === 'num' || f.spec.k === 'bool').map(f => ({ m, f })))
    const t = pickBy(fields, op.a)
    if (!t) return false
    try {
      t.m.inst[t.f.name] = t.f.spec.k === 'str' ? 5 : 'wrong'
      failures.push(`badWrite: an invalid value was accepted by field ${t.f.name}`)
    } catch (e: any) {
      if (!(e instanceof api.CrafterError) || e.code !== 'INVALID_VALUE') failures.push(`badWrite: expected INVALID_VALUE, got ${e && e.code ? e.code : e && e.message}`)
    }
    levels[levels.length - 1].doomed = true
    return true
  }

  /** Runs a nested transaction with its end, and checks what the nesting rule says of it (T2 to T9, T13 to T15, T17 to T20). */
  const runTx = (op: Op, path: string, end: TxEnd, catches: boolean): void => {
    const mark = autoruns.length
    const ref = snapshotState()
    const level: Level = { doomed: false, born: [] }
    const fault = new Error('boom')
    const value = { kept: path }
    let refusal: any = null
    let childEscape: any = null
    let result: any
    let thrown: any
    let threw = false
    levels.push(level)
    try {
      result = primary.transaction(() => {
        try {
          runOps(op.ops || [], null, path)
        } catch (e) {
          childEscape = e // an error that an inner transaction left uncaught
          throw e
        }
        if (end === 'doom') badWrite(op)
        if (end === 'throw') throw fault
        if (end === 'refuse') {
          refusal = api.refuse({ code: 'R', path })
          return refusal
        }
        return value
      })
    } catch (e) {
      threw = true
      thrown = e
    }
    levels.pop()
    // what the call must give: the error of an inner level as it is; the error of the function as it is; the refusal itself;
    // TRANSACTION_DOOMED for a doomed function that returned normally; the very value otherwise
    let outcome: 'escape' | 'throw' | 'refuse' | 'doomed' | 'value'
    if (childEscape !== null) outcome = 'escape'
    else if (end === 'throw') outcome = 'throw'
    else if (end === 'refuse') outcome = 'refuse'
    else outcome = level.doomed ? 'doomed' : 'value'
    const named = `nested transaction ${path} (${end}, ${outcome})`
    switch (outcome) {
      case 'escape': check(threw && Object.is(thrown, childEscape), `${named}: the error of an inner level was not rethrown as it is (T13)`); break
      case 'throw': check(threw && Object.is(thrown, fault), `${named}: the error of the function was not rethrown as it is (T13)`); break
      case 'refuse': check(!threw && Object.is(result, refusal) && api.isRefusal(result), `${named}: the refusal was not returned as it is, or something was thrown (T5)`); break
      case 'doomed': check(threw && thrown instanceof api.CrafterError && thrown.code === 'TRANSACTION_DOOMED', `${named}: a doomed function that returned normally must throw TRANSACTION_DOOMED, got ${threw ? thrown && thrown.code : 'a return'} (T14)`); break
      default: check(!threw && Object.is(result, value), `${named}: the value of the function was not returned as it is (T2)`)
    }
    if (outcome !== 'value') {
      abandons++
      abandonedNow.add(path)
      if (stats) stats.abandoned[outcome] = (stats.abandoned[outcome] || 0) + 1
      // T8, T9: the state read inside the root is the one of the savepoint
      const now = snapshotState()
      check(now.print === ref.print, `${named}: the state after the abandon is not the one of its savepoint (T8)`)
      check(now.idPrint === ref.idPrint, `${named}: a custom object after the abandon is not the one of its savepoint (T21)`)
      // T19, T20: what it created is dead at once, and its ranks are given back
      for (const b of level.born) {
        check(!api.isAlive(b.inst), `${named}: an instance created in it is still alive (T20)`)
        try {
          api.idOf(b.inst)
          failures.push(`${named}: idOf of an instance created in it did not throw (T20)`)
        } catch (e: any) {
          if (!(e instanceof api.CrafterError) || e.code !== 'DEAD_INSTANCE') failures.push(`${named}: idOf of a dead instance threw ${e && e.code}, expected DEAD_INSTANCE`)
        }
        minted.delete(b.id)
      }
      // T18: the autoruns created in it are disposed, never run, and their disposer is harmless
      for (const g of autoruns.splice(mark)) {
        g.dispose()
        g.disposed = true
        ghosts.push(g)
      }
      // T17 (B1): a computed value read after an abandon is exact
      for (const a of autoruns) {
        if (a.comp === null || a.disposed) continue
        a.inStepReads++
        const got = a.comp.get()
        const want = readPlan(schema, api, primary.root, a.cints)
        check(got === want, `${named}: a computed read after the abandon returned ${got}, expected ${want} (T17)`)
      }
    } else {
      levels[levels.length - 1].born.push(...level.born) // keeping merges into the enclosing level (T7)
      if (stats) stats.kept++
    }
    if (threw && !catches) throw thrown // the enclosing function does not catch what the call let out
  }

  // ----- the steps -------------------------------------------------------------------------------
  const unchangedReplicaWire = (): string => fingerprint(replica.getHydration().state)

  /** Autoruns of the replica: woken at most once, only when what they read changed; never without a batch. */
  const checkTwins = (at: string, lastBefore: Array<string | null>, runsBefore: number[], batchApplied: boolean): string | null => {
    for (let i = 0; i < twins.length; i++) {
      const t = twins[i]
      if (t.error) return `${at}: replica autorun ${i} threw while reading: ${t.error && t.error.stack ? t.error.stack : t.error}`
      const now = planOf(replica, t)
      const before = i < lastBefore.length ? lastBefore[i] : now
      const delta = t.runs - (i < runsBefore.length ? runsBefore[i] : t.runs)
      if (!batchApplied && delta !== 0) return `${at}: replica autorun ${i} ran although the replica received no batch`
      if (delta > 1) return `${at}: replica autorun ${i} ran ${delta} times for one batch`
      if (delta === 0 && now !== before) return `${at}: replica autorun ${i} was not woken although what it reads changed\nbefore: ${before}\nnow:    ${now}`
      if (delta === 1) {
        if (t.last !== now) return `${at}: replica autorun ${i} ran on a state that is not the one it should see`
        if (now === before) return `${at}: replica autorun ${i} ran although what it reads did not change (${now})`
      }
    }
    return null
  }

  for (let si = 0; si < c.steps.length; si++) {
    const step = c.steps[si]
    const at = `step ${si}`
    if (step.autorunBefore !== null) createAutorun(step.autorunBefore, false)
    if (failures.length > 0) return `${at}: ${failures.join('; ')}`

    // a caller may act on the two containers between two steps (the forks of epoch-replay.test.ts): it feeds the replica
    // itself and returns what it found wrong, or nothing
    const between: string | undefined = api.betweenSteps?.(primary, replica, si)
    if (between) return `${at}: between steps: ${between}`

    // warm every computed value outside a step: a rollback has a valid cache to give back
    const warm = autoruns.filter(a => a.comp !== null && !a.fresh)
    const compBefore = new Map<AutorunRecord, { value: string; evals: number }>()
    for (const a of warm) {
      a.inStepReads = 0
      const value = (a.comp as { get(): string }).get()
      if (value !== readPlan(schema, api, primary.root, a.cints)) return `${at}: a computed read outside a step returned ${value}, not what it computes now`
      compBefore.set(a, { value, evals: a.evals })
    }

    const before = snapshotState()
    if (before.problems.length > 0) return `${at}: before the step: ${before.problems.join('; ')}`
    const beforeTable = replicaTable()
    const runsBefore = autoruns.map(a => a.runs)
    const lastBefore = autoruns.map(a => a.last)
    const disposedBefore = autoruns.map(a => a.disposed)
    const twinRunsBefore = twins.map(t => t.runs)
    const twinLastBefore = twins.map(t => t.last)
    const aliveBefore = autoruns.length
    batches.length = 0
    minted.clear() // decision (A): ids are minted again after a refusal; only a repeat inside one root step is a fault
    levels = [{ doomed: false, born: [] }]
    rootEscape = null
    abandons = 0
    abandonedNow = new Set<string>()
    if (trace) trace.abandoned.push(abandonedNow)
    let error: any = null
    let predicted: string[] | null = null // the commit refusals that the final state of the step function calls for
    let finalRead: boolean | null = null // `netChange`: hasNetChange() as the last act of the root function (null: not read)
    let nullifyOutOfTree = false // at that read, a nullify reference of a node in the tree pointed at a node out of the tree
    try {
      open(primary, () => {
        try {
          runOps(step.ops, step.throwAfter, String(si))
        } catch (e) {
          rootEscape = e // what the function of the root lets out: the root rethrows it as it is (T13)
          throw e
        }
        predicted = predictCommit(schema, primary.root)
        if (net) {
          const col = collect(schema, primary.root)
          const published = new Set(col.models.map(m => m.inst))
          nullifyOutOfTree = col.models.some(m =>
            m.spec.fields.some(f => {
              if (f.spec.k !== 'ref' || !f.spec.nullify) return false
              const target = m.inst[f.name]
              return target !== null && target !== undefined && !published.has(target)
            }),
          )
          finalRead = primary.hasNetChange()
        }
        for (let i = 0; i < aliveBefore; i++) if (autoruns[i].runs !== runsBefore[i]) failures.push(`autorun ${i} ran during a step`)
      })
    } catch (e) {
      error = e
    }
    const accepted = error === null
    // The refusal expected, and nothing else: a step is refused if and only if one of these holds.
    //  - the function threw, or an error was left uncaught by a nested transaction (the function threw): that very error
    //    is rethrown, whatever happened before
    //  - the root itself is doomed: TRANSACTION_DOOMED (when a commit check fails too, either code)
    //  - the net result breaks a commit check: one of the predicted codes
    // A nested failure that the function caught calls for nothing: the nested transaction is undone alone (choice 58).
    const calledFor = predicted as string[] | null // assigned in the closure above
    let wanted: string
    if (rootEscape !== null) wanted = 'the error that left the function'
    else if (levels[0].doomed) wanted = ['TRANSACTION_DOOMED', ...(calledFor || [])].join(' or ')
    else if (calledFor !== null) wanted = calledFor.join(' or ')
    else wanted = ''
    const got = accepted
      ? ''
      : rootEscape !== null
        ? (Object.is(error, rootEscape) ? wanted : `another error (${error && error.code ? error.code : error && error.message}) than the one that left the function`)
        : error instanceof api.CrafterError ? error.code : error instanceof Error && error.message === 'boom' ? 'the error thrown by the step function' : `an unexpected error: ${error && error.stack ? error.stack : error}`
    if (failures.length > 0) return `${at}: ${failures.join('; ')}`
    if (wanted === '' && !accepted) return `${at}: the step was refused with ${got} although nothing in its final state calls for a refusal`
    if (wanted !== '' && accepted) return `${at}: the step was accepted although it must be refused with ${wanted}`
    if (wanted !== '' && !wanted.split(' or ').includes(got)) return `${at}: the step was refused with ${got}, expected ${wanted}`
    if (stats) {
      stats.steps++
      if (accepted) stats.accepted++
      else stats.refused[got] = (stats.refused[got] || 0) + 1
    }

    const after = snapshotState()
    if (after.problems.length > 0) return `${at}: after the step: ${after.problems.join('; ')}`
    const fresh = autoruns.filter(a => a.fresh)
    // an autorun created in an abandoned nested transaction never runs, whatever commits later (T18)
    for (const g of ghosts) if (g.runs !== 0) return `${at}: an autorun created in an abandoned nested transaction ran`
    const record = (ok: boolean): void => {
      if (!trace) return
      trace.steps.push({
        accepted: ok,
        // the hydrated state only: the numbers `identityOf` gives to custom objects and to frozen values depend on the order in
        // which a run meets them, and a twin without the abandoned operations never meets what died in them
        state: fullPrint(after.wire),
        ids: JSON.stringify(Array.from(after.ids.values())),
        batch: JSON.stringify(batches.map(b => ({ id: b.id, origin: b.origin, patches: b.patches, inverse: b.inverse }))),
        runs: autoruns.map(a => a.runs),
      })
    }

    if (!accepted) {
      const isBoom = error instanceof Error && error.message === 'boom'
      if (!isBoom && !(error instanceof api.CrafterError)) return `${at}: refused with an error that is not a CrafterError: ${error && error.stack ? error.stack : error}`
      if (batches.length > 0) return `${at}: a refused step emitted a batch`
      if (after.print !== before.print) return `${at}: a refused step changed the state`
      if (after.idPrint !== before.idPrint) return `${at}: a refused step changed a custom object (identity or content)`
      if (fingerprint(primary.getSnapshot()) !== fingerprint(toUserSnapshot(before.wire))) return `${at}: after a refused step the user snapshot is not the one of before the step`
      if (after.batch !== before.batch || primary.batchId !== before.batch) return `${at}: a refused step consumed a batch number`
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
      // computed values: cache and sources given back, nothing recomputed by the rollback or by the next read
      for (const [a, was] of compBefore) {
        if (a.evals - was.evals > a.inStepReads + abandons) return `${at}: a computed was evaluated although nobody read it in the refused step`
        const evalsNow = a.evals
        const value = (a.comp as { get(): string }).get()
        if (value !== was.value) return `${at}: after a refused step a computed returns ${value}, not the value of before (${was.value})`
        if (a.evals !== evalsNow) return `${at}: a computed was recomputed after a refused step (its cache was not given back)`
      }
      if (unchangedReplicaWire() !== fingerprint(before.wire)) return `${at}: replica diverged on a refused step`
      const t = checkTwins(at, twinLastBefore, twinRunsBefore, false)
      if (t !== null) return t
      record(false)
      continue
    }

    // accepted
    const changed = after.print !== before.print
    if (batches.length > 1) return `${at}: ${batches.length} batches for one root step`
    if (changed && batches.length === 0) return `${at}: the state changed but no batch was emitted`
    if (!changed && batches.length === 1) return `${at}: nothing changed but a batch was emitted: ${JSON.stringify(batches[0].patches)}`

    // choice 66, NC4, checked both ways: the last read of a root function that commits is `true` exactly when the commit is a
    // step (one more batch number, one batch for the subscriber)
    const read = finalRead as boolean | null
    if (read !== null) {
      const moved = primary.batchId !== before.batch
      if (read && !moved) return `${at}: the last hasNetChange() read was true but the commit is no step (batchId ${primary.batchId} did not move; NC4)`
      if (!read && moved) return `${at}: the last hasNetChange() read was false but the commit is a step (batchId ${before.batch} to ${primary.batchId}; NC4)`
      if (read !== (batches.length === 1)) return `${at}: the last hasNetChange() read was ${read} and the subscriber received ${batches.length} batch(es) (NC4)`
      if (stats) {
        stats.lastReads[read ? 'true' : 'false']++
        if (!read && nullifyOutOfTree) stats.nullifyOutOfTree++
      }
    }

    if (batches.length === 1) {
      if (stats) stats.batches++
      const b = batches[0]
      if (b.id !== before.batch + 1 || primary.batchId !== b.id) return `${at}: batch id ${b.id}, expected ${before.batch + 1}`
      if (b.origin !== 'p') return `${at}: batch origin ${b.origin}`
      if (b.patches.length === 0) return `${at}: an empty batch was emitted`
      if (stats) stats.reorders += b.patches.filter((p: any) => p.op === 'reorder').length
      // a reorder carries exactly the keys of its collection, at the final path (the strict applier below checks the rest)
      for (const p of b.patches.concat(b.inverse || [])) {
        if (p.op === 'reorder' && (!Array.isArray(p.order) || p.order.length < 3 || new Set(p.order).size !== p.order.length || Object.keys(p).sort().join() !== 'op,order,path')) {
          return `${at}: a malformed reorder: ${JSON.stringify(p)}`
        }
      }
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
      // identity on the replica: an instance whose id survives the batch is the same instance; the others are dead
      const afterTable = replicaTable()
      for (const [id, inst] of beforeTable) {
        if (afterTable.has(id)) {
          if (afterTable.get(id) !== inst) return `${at}: the replica replaced the instance of id ${id} (identity lost: a move was applied as remove then add)\npatches: ${JSON.stringify(b.patches)}`
        } else if (api.isAlive(inst)) {
          return `${at}: the replica removed id ${id} from its tree but the instance is still alive`
        }
      }
      const tw = checkTwins(at, twinLastBefore, twinRunsBefore, true)
      if (tw !== null) return tw
    } else {
      if (after.batch !== before.batch) return `${at}: batch number moved without a batch`
      if (unchangedReplicaWire() !== fingerprint(before.wire)) return `${at}: replica changed without a batch`
      const tw = checkTwins(at, twinLastBefore, twinRunsBefore, false)
      if (tw !== null) return tw
    }

    if (fingerprint(primary.getSnapshot()) !== fingerprint(toUserSnapshot(after.wire))) {
      return `${at}: user snapshot differs from the wire form\nsnapshot: ${fingerprint(primary.getSnapshot())}\nwire:     ${fingerprint(toUserSnapshot(after.wire))}`
    }

    const ids: string[] = []
    const refs: string[] = []
    const wireProblems: string[] = []
    scanWire(after.wire, ids, refs, wireProblems)
    if (wireProblems.length > 0) return `${at}: ${wireProblems[0]}`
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

    // computed values: right value, at most one run at the commit, lazy
    for (const [a, was] of compBefore) {
      // an abandoned nested transaction may cost one more run of a computed (T17): never fewer
      if (a.evals - was.evals > a.inStepReads + 1 + abandons) return `${at}: a computed ran ${a.evals - was.evals} times for ${a.inStepReads} read(s) in the step and one commit`
      const evalsNow = a.evals
      const value = (a.comp as { get(): string }).get()
      const want = readPlan(schema, api, primary.root, a.cints)
      if (value !== want) return `${at}: a computed returns ${value} after the commit, expected ${want}`
      if (a.evals - evalsNow > 1) return `${at}: one read of a computed ran its function ${a.evals - evalsNow} times`
    }

    // autoruns
    for (let i = 0; i < autoruns.length; i++) {
      const a = autoruns[i]
      if (a.error) return `${at}: autorun ${i} threw while reading: ${a.error && a.error.stack ? a.error.stack : a.error}`
      const now = a.disposed ? null : planOf(primary, a)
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
    record(true)
  }
  // the same hook once more, after the last step: what it reads between two steps is read for the last one too
  const end: string | undefined = api.betweenSteps?.(primary, replica, c.steps.length, true)
  if (end) return `after the last step: ${end}`
  return null
}
