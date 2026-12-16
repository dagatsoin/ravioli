/**
 * Kernel: nodes, per-slot notebook (carnet), steps, emission of patches, observers and computed values.
 * Deviation from the plan, logged in CRAFTER-PLAN.md: collections are copied on the first write of a step
 * (O(size of the collection)), not cell by cell.
 */
import { CrafterError, ErrorCode, resolve, RT } from './schema'

export interface Entry { key: string; v: any }
export type Patch =
  | { op: 'add'; path: string; value: any; after?: string | null }
  | { op: 'remove'; path: string }
  | { op: 'replace'; path: string; value: any }
  | { op: 'move'; from: string; path: string; after?: string | null }
export interface Batch { id: number; origin: string; patches: Patch[]; inverse?: Patch[] }

// ---------------------------------------------------------------------------------------------------
// channels and observers

export class Chan {
  observers: Set<Obs> | null = null
  stamp = 0
  bstep = -1
}
export interface Obs {
  sources: Map<Chan | Computed, any>
  dependents?: Set<Obs>
}

export class Computed implements Obs {
  sources = new Map<Chan | Computed, any>()
  dependents = new Set<Obs>()
  has = false
  value: any
  clock = 0
  cstep = -1
  constructor(private c: Core, private fn: () => any) {}

  private stale(): boolean {
    if (!this.has) return true
    for (const [src, seen] of this.sources) {
      if (src instanceof Chan) {
        if (src.stamp > this.clock) return true
      } else if (!Object.is(src.peek(), seen)) return true
    }
    return false
  }

  /** Revalidates without tracking. */
  peek(): any {
    if (this.stale()) this.recompute()
    return this.value
  }

  get(): any {
    const v = this.peek()
    const o = this.c.current
    if (o) {
      o.sources.set(this, v)
      this.dependents.add(o)
    }
    return v
  }

  private recompute(): void {
    const c = this.c
    if (c.depth > 0 && this.cstep !== c.stepNo) {
      const snap = { has: this.has, value: this.value, clock: this.clock, sources: new Map(this.sources), cstep: this.cstep }
      this.cstep = c.stepNo
      c.journal.push(() => {
        this.has = snap.has
        this.value = snap.value
        this.clock = snap.clock
        this.cstep = snap.cstep
        this.setSources(snap.sources)
      })
    }
    for (const src of this.sources.keys()) this.unlink(src)
    this.sources = new Map()
    const prev = c.current
    c.current = this
    this.clock = c.clock
    try {
      this.value = this.fn()
      this.has = true
    } finally {
      c.current = prev
    }
    for (const src of this.sources.keys()) this.link(src)
  }

  private link(src: Chan | Computed): void {
    if (src instanceof Chan) (src.observers ||= new Set()).add(this)
    else src.dependents.add(this)
  }
  private unlink(src: Chan | Computed): void {
    if (src instanceof Chan) src.observers?.delete(this)
    else src.dependents.delete(this)
  }
  private setSources(next: Map<Chan | Computed, any>): void {
    for (const s of this.sources.keys()) this.unlink(s)
    this.sources = next
    for (const s of next.keys()) this.link(s)
  }
}

class Autorun implements Obs {
  sources = new Map<Chan | Computed, any>()
  disposed = false
  constructor(private c: Core, private fn: () => void, readonly seq: number) {}

  unsubscribe(): void {
    for (const s of this.sources.keys()) {
      if (s instanceof Chan) s.observers?.delete(this)
      else s.dependents.delete(this)
    }
    this.sources = new Map()
  }

  run(): void {
    this.unsubscribe()
    const prev = this.c.current
    this.c.current = this
    try {
      this.fn()
    } finally {
      this.c.current = prev
    }
    for (const s of this.sources.keys()) {
      if (s instanceof Chan) (s.observers ||= new Set()).add(this)
    }
  }

  dirty(changed: Set<Chan>): boolean {
    for (const [s, seen] of this.sources) {
      if (s instanceof Chan) {
        if (changed.has(s)) return true
      } else if (!Object.is(s.peek(), seen)) return true
    }
    return false
  }

  dispose(): void {
    this.disposed = true
    this.unsubscribe()
  }
}

// ---------------------------------------------------------------------------------------------------
// nodes

let uid = 0

export class ModelNode {
  $c!: Core
  $t!: RT
  $id!: string
  $parent: Node | null = null
  $pkey: string | null = null
  $live = true
  $root = false
  $v: Record<string, any> = {}
  $old: Record<string, any> = {}
  $touched: string[] = []
  $vstep = -1
  $chans: Map<string, Chan> | null = null
  $linkStep = -1
  $oldParent: Node | null = null
  $oldPkey: string | null = null
  $born = -1
  readonly $uid = ++uid

  $check(): void {
    if (!this.$live) throw new CrafterError('DEAD_INSTANCE', 'this instance is dead')
  }
}

export abstract class Coll {
  $c!: Core
  $kind!: 'list' | 'map' | 'set'
  $item!: RT
  $owner!: ModelNode
  $prop!: string
  $entries: Entry[] = []
  $idx = new Map<string, Entry>()
  $old: { entries: Entry[]; idx: Map<string, Entry> } | null = null
  $cstep = -1
  $chans: Map<string, Chan> | null = null
  get $live(): boolean {
    return this.$owner.$live
  }
  $check(): void {
    if (!this.$owner.$live) throw new CrafterError('DEAD_INSTANCE', 'this instance is dead')
  }
}
export type Node = ModelNode | Coll

export const isModel = (x: any): x is ModelNode => x instanceof ModelNode
const isPrimRT = (r: RT): boolean => r.kind === 'str' || r.kind === 'num' || r.kind === 'bool'
const primOk = (r: RT, v: any): boolean =>
  (r.kind === 'str' && typeof v === 'string') ||
  (r.kind === 'num' && typeof v === 'number' && Number.isFinite(v)) ||
  (r.kind === 'bool' && typeof v === 'boolean')

const esc = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1')

function lis(a: number[]): Set<number> {
  // indexes (in a) of a longest increasing subsequence
  const tails: number[] = []
  const prev: number[] = new Array(a.length).fill(-1)
  for (let i = 0; i < a.length; i++) {
    let lo = 0
    let hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (a[tails[mid]] < a[i]) lo = mid + 1
      else hi = mid
    }
    if (lo > 0) prev[i] = tails[lo - 1]
    tails[lo] = i
  }
  const out = new Set<number>()
  let k = tails.length ? tails[tails.length - 1] : -1
  while (k >= 0) {
    out.add(k)
    k = prev[k]
  }
  return out
}

// ---------------------------------------------------------------------------------------------------
// views (before / after)

interface Link { p: Node | null; k: string | null }
interface View {
  link(n: Node): Link
  entries(c: Coll): Entry[]
  leaf(n: ModelNode, prop: string): any
}

// ---------------------------------------------------------------------------------------------------
// the container core

export interface CoreOptions {
  origin?: string
  replica?: boolean
  inverse?: boolean
  onError?: (e: unknown) => void
}

export class Core {
  root!: ModelNode
  origin: string
  replica: boolean
  inverse: boolean
  onError: (e: unknown) => void
  idCounter = 0
  batchId = 0
  clock = 0
  stepNo = 0
  depth = 0
  doomed = false
  waking = false
  draining = false
  applying = false
  current: Obs | null = null
  journal: Array<() => void> = []
  linkTouched: ModelNode[] = []
  collsTouched: Coll[] = []
  modelsTouched: ModelNode[] = []
  born: ModelNode[] = []
  pending: Autorun[] = []
  queue: Array<() => void> = []
  subscribers: Array<(b: Batch) => void> = []
  autoruns = new Set<Autorun>()
  autorunSeq = 0
  changed = new Set<Chan>()
  Classes = new Map<RT, any>()
  afterView: View
  beforeView: View

  constructor(options: CoreOptions) {
    this.origin = options.origin ?? 'o'
    this.replica = options.replica ?? false
    this.inverse = options.inverse ?? false
    this.onError = options.onError ?? ((e: unknown) => (globalThis as any).console.error(e))
    this.afterView = {
      link: n => (n instanceof ModelNode ? { p: n.$parent, k: n.$pkey } : { p: n.$owner, k: n.$prop }),
      entries: c => c.$entries,
      leaf: (n, prop) => n.$v[prop],
    }
    this.beforeView = {
      link: n =>
        n instanceof ModelNode
          ? n.$linkStep === this.stepNo ? { p: n.$oldParent, k: n.$oldPkey } : { p: n.$parent, k: n.$pkey }
          : { p: n.$owner, k: n.$prop },
      entries: c => (c.$cstep === this.stepNo ? c.$old!.entries : c.$entries),
      leaf: (n, prop) => (n.$vstep === this.stepNo && prop in n.$old ? n.$old[prop] : n.$v[prop]),
    }
  }

  // ---- errors and guards ---------------------------------------------------------------------------

  fail(code: ErrorCode, message: string): never {
    if (this.depth > 0) this.doomed = true
    throw new CrafterError(code, message)
  }

  assertStep(): void {
    if (this.depth === 0) throw new CrafterError('WRITE_OUTSIDE_STEP', 'writes are only allowed inside a step')
  }

  newId(): string {
    return `${this.origin}-${++this.idCounter}`
  }

  // ---- channels --------------------------------------------------------------------------------------

  chanOf(owner: { $chans: Map<string, Chan> | null }, name: string): Chan {
    const m = (owner.$chans ||= new Map())
    let ch = m.get(name)
    if (!ch) m.set(name, (ch = new Chan()))
    return ch
  }

  track(owner: { $chans: Map<string, Chan> | null }, name: string): void {
    const o = this.current
    if (!o) return
    const ch = this.chanOf(owner, name)
    o.sources.set(ch, undefined)
    if (o instanceof Computed) (ch.observers ||= new Set()).add(o)
  }

  bump(owner: { $chans: Map<string, Chan> | null }, name: string): void {
    const ch = owner.$chans?.get(name)
    if (!ch) return
    this.bumpChan(ch)
  }
  bumpChan(ch: Chan): void {
    if (ch.bstep !== this.stepNo) {
      const old = ch.stamp
      ch.bstep = this.stepNo
      this.journal.push(() => {
        ch.stamp = old
        ch.bstep = -1
      })
    }
    ch.stamp = ++this.clock
  }

  // ---- links -----------------------------------------------------------------------------------------

  setLink(n: ModelNode, parent: Node | null, key: string | null): void {
    if (n.$linkStep !== this.stepNo) {
      n.$oldParent = n.$parent
      n.$oldPkey = n.$pkey
      n.$linkStep = this.stepNo
      this.linkTouched.push(n)
      this.journal.push(() => {
        n.$linkStep = -1
      })
    }
    const p = n.$parent
    const k = n.$pkey
    this.journal.push(() => {
      n.$parent = p
      n.$pkey = k
    })
    n.$parent = parent
    n.$pkey = key
  }

  // ---- model slots -----------------------------------------------------------------------------------

  readSlot(n: ModelNode, prop: string): any {
    n.$check()
    this.track(n, prop)
    return n.$v[prop]
  }

  /** Writes a slot value (journal, stamp). */
  putSlot(n: ModelNode, prop: string, value: any): void {
    if (n.$vstep !== this.stepNo) {
      n.$vstep = this.stepNo
      n.$old = {}
      n.$touched = []
      this.modelsTouched.push(n)
      this.journal.push(() => {
        n.$vstep = -1
      })
    }
    if (!(prop in n.$old)) {
      n.$old[prop] = n.$v[prop]
      n.$touched.push(prop)
    }
    const prev = n.$v[prop]
    this.journal.push(() => {
      n.$v[prop] = prev
    })
    n.$v[prop] = value
    this.bump(n, prop)
  }

  writeSlot(n: ModelNode, prop: string, value: any): void {
    this.assertStep()
    n.$check()
    const r = resolve(n.$t.props[prop])
    const kind = r.kind
    if (kind === 'model' || (kind === 'nullable' && resolve(r.inner).kind === 'model')) {
      if (value === null) {
        if (kind === 'model') this.fail('INVALID_VALUE', `"${prop}" does not accept null`)
        const cur = n.$v[prop]
        if (cur === null) return
        this.setLink(cur, null, null)
        this.putSlot(n, prop, null)
        return
      }
      if (!isModel(value) || !this.sameModelType(resolve(kind === 'model' ? r : r.inner), value)) {
        this.fail('INVALID_VALUE', `"${prop}" expects a model instance`)
      }
      if (n.$v[prop] === value) return
      this.attach(value, n, prop, n)
      const cur = n.$v[prop]
      if (cur !== null) this.setLink(cur, null, null)
      this.putSlot(n, prop, value)
      return
    }
    if (kind === 'list' || kind === 'map' || kind === 'set') this.fail('INVALID_VALUE', `"${prop}" is a collection: it cannot be assigned`)
    // leaf
    const leafRT = kind === 'nullable' ? resolve(r.inner) : r
    if (value === null && kind === 'nullable') {
      if (n.$v[prop] !== null) this.putSlot(n, prop, null)
      return
    }
    if (value === undefined || value === null || !isPrimRT(leafRT) || !primOk(leafRT, value)) {
      this.fail('INVALID_VALUE', `invalid value for "${prop}"`)
    }
    if (Object.is(n.$v[prop], value)) return
    this.putSlot(n, prop, value)
  }

  sameModelType(r: RT, v: ModelNode): boolean {
    return v.$t === r
  }

  /** Checks and detaches `node` from its current slot so that it can be attached to (target, key). */
  attach(node: ModelNode, target: Node, key: string, targetOwnerForCycle: Node): void {
    node.$check()
    if (node.$c !== this) this.fail('CROSS_CONTAINER_MOVE', 'the instance belongs to another container')
    // cycle: the target must not be inside node
    let a: Node | null = targetOwnerForCycle
    while (a) {
      if (a === node) this.fail('CYCLE', 'a node cannot be moved into its own subtree')
      a = a instanceof ModelNode ? a.$parent : a.$owner
    }
    const p = node.$parent
    if (p) this.vacate(node, p)
    this.setLink(node, target, key)
  }

  vacate(node: ModelNode, p: Node): void {
    if (p instanceof ModelNode) {
      this.putSlot(p, node.$pkey!, null)
    } else {
      this.touchColl(p)
      const i = p.$entries.findIndex(e => e.key === node.$pkey)
      if (i >= 0) this.removeAt(p, i)
    }
  }

  // ---- collections -----------------------------------------------------------------------------------

  touchColl(c: Coll): void {
    if (c.$cstep === this.stepNo) return
    c.$cstep = this.stepNo
    c.$old = { entries: c.$entries.slice(), idx: new Map(c.$idx) }
    this.collsTouched.push(c)
    const { entries, idx } = c.$old
    this.journal.push(() => {
      c.$entries = entries
      c.$idx = idx
      c.$cstep = -1
    })
    c.$entries = c.$entries.slice()
    c.$idx = new Map(c.$idx)
  }

  /** Stamps the channels of a collection after a structural write. */
  bumpColl(c: Coll, lo: number, hi: number, lenChanged: boolean, keys: string[] = [], vals = false): void {
    this.bump(c, 'order')
    if (lenChanged) this.bump(c, 'len')
    if (vals) this.bump(c, 'vals')
    if (!c.$chans) return
    for (const name of c.$chans.keys()) {
      if (name.charCodeAt(0) === 112 /* p */ && name.length > 1 && /^p\d+$/.test(name)) {
        const i = Number(name.slice(1))
        if (i >= lo && i <= hi) this.bump(c, name)
      } else if (name.startsWith('k:') && keys.includes(name.slice(2))) this.bump(c, name)
    }
  }

  removeAt(c: Coll, i: number): Entry {
    const [e] = c.$entries.splice(i, 1)
    c.$idx.delete(e.key)
    if (isModel(e.v)) this.setLink(e.v, null, null)
    this.bumpColl(c, i, Infinity, true, [e.key])
    return e
  }

  insertAt(c: Coll, i: number, e: Entry): void {
    c.$entries.splice(i, 0, e)
    c.$idx.set(e.key, e)
    this.bumpColl(c, i, Infinity, true, [e.key])
  }

  // ---- creation --------------------------------------------------------------------------------------

  classOf(t: RT): any {
    let cls = this.Classes.get(t)
    if (cls) return cls
    cls = class extends ModelNode {}
    for (const prop of t.keys as string[]) {
      Object.defineProperty(cls.prototype, prop, {
        get(this: ModelNode) {
          return this.$c.readSlot(this, prop)
        },
        set(this: ModelNode, v: any) {
          this.$c.writeSlot(this, prop, v)
        },
        enumerable: true,
        configurable: true,
      })
    }
    this.Classes.set(t, cls)
    return cls
  }

  /** Builds a model node from an Input (fresh ids). */
  fromInput(t: RT, input: any, bornStep: number): ModelNode {
    const Cls = this.classOf(t)
    const n: ModelNode = new Cls()
    n.$c = this
    n.$t = t
    n.$id = this.newId()
    n.$born = bornStep
    if (bornStep >= 0) {
      n.$linkStep = this.stepNo
      this.linkTouched.push(n)
      this.born.push(n)
    }
    if (input === null || typeof input !== 'object') throw new CrafterError('INVALID_VALUE', `input of "${t.name}" must be an object`)
    for (const prop of t.keys as string[]) {
      const r = resolve(t.props[prop])
      const given = input[prop]
      n.$v[prop] = this.buildSlot(n, prop, r, given, prop in input && given !== undefined, bornStep)
    }
    return n
  }

  buildSlot(owner: ModelNode, prop: string, r: RT, given: any, has: boolean, bornStep: number): any {
    switch (r.kind) {
      case 'str': case 'num': case 'bool':
        if (!has || !primOk(r, given)) throw new CrafterError('SCHEMA_ERROR', `missing or invalid "${prop}" in the input`)
        return given
      case 'model': {
        if (!has) throw new CrafterError('SCHEMA_ERROR', `missing model "${prop}" in the input`)
        const child = this.fromInput(r, given, bornStep)
        child.$parent = owner
        child.$pkey = prop
        return child
      }
      case 'nullable': {
        const inner = resolve(r.inner)
        if (!has || given === null) return null
        return this.buildSlot(owner, prop, inner, given, true, bornStep)
      }
      case 'list': case 'map': case 'set': {
        const c = this.newColl(r, owner, prop)
        if (has) this.fillColl(c, given, bornStep)
        return c
      }
      default:
        throw new CrafterError('SCHEMA_ERROR', `type "${r.kind}" is not supported yet`)
    }
  }

  newColl(r: RT, owner: ModelNode, prop: string): Coll {
    const c: Coll = r.kind === 'list' ? new ListNode() : r.kind === 'map' ? new MapNode() : new SetNode()
    c.$c = this
    c.$kind = r.kind as 'list' | 'map' | 'set'
    c.$item = resolve(r.item)
    c.$owner = owner
    c.$prop = prop
    const k = c.$item.kind
    if (r.kind !== 'set' && !(isPrimRT(c.$item) || k === 'model')) {
      throw new CrafterError('SCHEMA_ERROR', 'collection items must be primitives or models')
    }
    return c
  }

  fillColl(c: Coll, given: any, bornStep: number): void {
    const add = (key: string, v: any): void => {
      const e = { key, v }
      c.$entries.push(e)
      c.$idx.set(key, e)
    }
    const item = (x: any): any => {
      if (isModel(c.$item) || c.$item.kind !== 'model') {
        if (!primOk(c.$item, x)) throw new CrafterError('INVALID_VALUE', 'invalid collection item')
        return x
      }
      const n = this.fromInput(c.$item, x, bornStep)
      n.$parent = c
      return n
    }
    if (c.$kind === 'list') {
      for (const x of given as any[]) {
        const v = item(x)
        const key = isModel(v) ? v.$id : this.newId()
        if (isModel(v)) v.$pkey = key
        add(key, v)
      }
    } else if (c.$kind === 'map') {
      for (const k of Object.keys(given)) {
        const v = item(given[k])
        if (isModel(v)) v.$pkey = k
        add(k, v)
      }
    } else {
      for (const x of given as any[]) {
        if (!primOk(c.$item, x)) throw new CrafterError('INVALID_VALUE', 'invalid set item')
        if (!c.$idx.has(String(x))) add(String(x), x)
      }
    }
  }

  create(t: RT, input: any): ModelNode {
    this.assertStep()
    try {
      return this.fromInput(resolve(t), input, this.stepNo)
    } catch (e) {
      if (e instanceof CrafterError) this.doomed = true
      throw e
    }
  }

  /** Builds a model node from a wire form (ids kept). Outside any step. */
  fromWire(t: RT, w: any): ModelNode {
    const Cls = this.classOf(t)
    const n: ModelNode = new Cls()
    n.$c = this
    n.$t = t
    n.$id = w.$id
    for (const prop of t.keys as string[]) {
      const r = resolve(t.props[prop])
      const x = w[prop]
      n.$v[prop] = this.slotFromWire(n, prop, r, x)
    }
    return n
  }

  slotFromWire(owner: ModelNode, prop: string, r: RT, x: any): any {
    switch (r.kind) {
      case 'model': {
        const child = this.fromWire(r, x)
        child.$parent = owner
        child.$pkey = prop
        return child
      }
      case 'nullable':
        return x === null ? null : this.slotFromWire(owner, prop, resolve(r.inner), x)
      case 'list': case 'map': case 'set': {
        const c = this.newColl(r, owner, prop)
        const add = (key: string, v: any): void => {
          const e = { key, v }
          c.$entries.push(e)
          c.$idx.set(key, e)
        }
        const val = (key: string, y: any): any => {
          if (c.$item.kind !== 'model') return y
          const m = this.fromWire(c.$item, y)
          m.$parent = c
          m.$pkey = key
          return m
        }
        if (r.kind === 'list') for (const e of x.$list) add(e.$id, val(e.$id, e.value))
        else if (r.kind === 'map') for (const e of x.$map) add(e.$key, val(e.$key, e.value))
        else for (const v of x.$set) add(String(v), v)
        return c
      }
      default:
        return x
    }
  }

  applyBatch(_batch: Batch): void {
    throw new CrafterError('BAD_PATCH', 'applyBatch is not written yet')
  }

  // ---- steps -----------------------------------------------------------------------------------------

  step(fn: (root: any) => any): any {
    if (this.replica && !this.applying) throw new CrafterError('REPLICA_READ_ONLY', 'a replica is read-only')
    if (this.waking) {
      this.queue.push(() => this.rootStep(fn))
      return undefined
    }
    if (this.depth > 0) {
      try {
        return fn(this.root)
      } catch (e) {
        this.doomed = true
        throw e
      }
    }
    return this.rootStep(fn)
  }

  begin(): void {
    this.stepNo++
    this.depth = 1
    this.doomed = false
    this.journal = []
    this.linkTouched = []
    this.collsTouched = []
    this.modelsTouched = []
    this.born = []
    this.pending = []
    this.changed = new Set()
  }

  rollback(): void {
    for (let i = this.journal.length - 1; i >= 0; i--) this.journal[i]()
    for (const n of this.born) n.$live = false
    for (const a of this.pending) a.dispose()
    this.depth = 0
    this.doomed = false
    this.journal = []
    this.pending = []
  }

  rootStep(fn: (root: any) => any, batchOverride?: { patches: Patch[]; inverse?: Patch[] }): any {
    this.begin()
    let result: any
    let batch: Batch | null = null
    try {
      result = fn(this.root)
      if (this.doomed) throw new CrafterError('STEP_DOOMED', 'a nested step or a mutator failed: the root step is refused')
      batch = this.prepare(batchOverride)
    } catch (e) {
      this.rollback()
      throw e
    }
    this.seal(batch)
    return result
  }

  /** Commit checks, emission, deaths. May throw: the caller rolls back. */
  prepare(override?: { patches: Patch[]; inverse?: Patch[] }): Batch | null {
    for (const n of this.modelsTouched) {
      for (const prop of n.$touched) {
        const r = resolve(n.$t.props[prop])
        if (r.kind === 'model' && n.$v[prop] === null && this.pub(this.afterView, n)) {
          throw new CrafterError('REQUIRED_SLOT_VACATED', `required field "${prop}" was left empty`)
        }
      }
    }
    this.computeChanged()
    let batch: Batch | null = null
    if (!override) {
      const patches = this.emit(this.beforeView, this.afterView)
      if (patches.length > 0) {
        batch = { id: this.batchId + 1, origin: this.origin, patches }
        if (this.inverse) batch.inverse = this.emit(this.afterView, this.beforeView)
      }
    }
    for (const n of this.linkTouched) {
      if (n.$live && !this.pub(this.afterView, n)) this.kill(n)
    }
    return batch
  }

  kill(n: ModelNode): void {
    if (!n.$live) return
    n.$live = false
    this.release(n)
    for (const prop of n.$t.keys as string[]) {
      const v = n.$v[prop]
      if (v instanceof ModelNode) this.kill(v)
      else if (v instanceof Coll) {
        this.release(v)
        for (const e of v.$entries) if (e.v instanceof ModelNode) this.kill(e.v)
      }
    }
  }

  release(o: { $chans: Map<string, Chan> | null }): void {
    if (!o.$chans) return
    for (const ch of o.$chans.values()) {
      if (ch.observers) {
        for (const ob of ch.observers) ob.sources.delete(ch)
        ch.observers.clear()
      }
    }
  }

  seal(batch: Batch | null): void {
    const pending = this.pending
    const changed = this.changed
    this.depth = 0
    this.journal = []
    this.linkTouched = []
    this.collsTouched = []
    this.modelsTouched = []
    this.born = []
    this.pending = []
    if (batch) this.batchId = batch.id
    this.wake(batch, pending, changed)
  }

  wake(batch: Batch | null, pending: Autorun[], changed: Set<Chan>): void {
    const outer = this.waking
    this.waking = true
    try {
      if (batch) for (const s of this.subscribers.slice()) this.guard(() => s(batch))
      const candidates = new Set<Autorun>()
      const seen = new Set<Computed>()
      const mark = (o: Obs): void => {
        if (o instanceof Autorun) candidates.add(o)
        else if (o instanceof Computed && !seen.has(o)) {
          seen.add(o)
          for (const d of o.dependents) mark(d)
        }
      }
      for (const ch of changed) if (ch.observers) for (const o of Array.from(ch.observers)) mark(o)
      for (const a of Array.from(candidates).sort((x, y) => x.seq - y.seq)) {
        if (a.disposed || pending.includes(a)) continue
        this.guard(() => {
          if (a.dirty(changed)) a.run()
        })
      }
      for (const a of pending) if (!a.disposed) this.guard(() => a.run())
    } finally {
      this.waking = outer
    }
    if (!outer) this.drain()
  }

  guard(fn: () => void): void {
    try {
      fn()
    } catch (e) {
      this.onError(e)
    }
  }

  drain(): void {
    if (this.draining) return
    this.draining = true
    try {
      while (this.queue.length) {
        const q = this.queue.shift()!
        try {
          q()
        } catch (e) {
          this.onError(e)
        }
      }
    } finally {
      this.draining = false
    }
  }

  autorun(fn: () => void): () => void {
    const a = new Autorun(this, fn, ++this.autorunSeq)
    this.autoruns.add(a)
    if (this.depth > 0) this.pending.push(a)
    else {
      const outer = this.waking
      this.waking = true
      try {
        a.run()
      } finally {
        this.waking = outer
      }
      if (!outer) this.drain()
    }
    return () => {
      a.dispose()
      this.autoruns.delete(a)
    }
  }

  // ---- net change of channels ------------------------------------------------------------------------

  computeChanged(): void {
    const changed = this.changed
    for (const n of this.modelsTouched) {
      if (!n.$chans) continue
      for (const prop of n.$touched) {
        const ch = n.$chans.get(prop)
        if (ch && !Object.is(n.$old[prop], n.$v[prop])) changed.add(ch)
      }
    }
    for (const c of this.collsTouched) {
      if (!c.$chans) continue
      const old = c.$old!
      const oe = old.entries
      const ne = c.$entries
      const same = (a: Entry | undefined, b: Entry | undefined): boolean =>
        a === b || (a !== undefined && b !== undefined && a.key === b.key && Object.is(a.v, b.v))
      const sameKey = (a: Entry | undefined, b: Entry | undefined): boolean =>
        (a === undefined && b === undefined) || (a !== undefined && b !== undefined && a.key === b.key)
      for (const [name, ch] of c.$chans) {
        let diff = false
        if (name === 'len') diff = oe.length !== ne.length
        else if (name === 'order') {
          const cmp = c.$kind === 'list' ? same : sameKey
          diff = oe.length !== ne.length || oe.some((e, i) => !cmp(e, ne[i]))
        } else if (name === 'vals') {
          diff = oe.some(e => {
            const m = c.$idx.get(e.key)
            return m !== undefined && !Object.is(m.v, e.v)
          })
        } else if (name.startsWith('k:')) {
          const k = name.slice(2)
          const a = old.idx.get(k)
          const b = c.$idx.get(k)
          diff = !((a === undefined && b === undefined) || (a !== undefined && b !== undefined && Object.is(a.v, b.v)))
        } else if (/^p\d+$/.test(name)) {
          const i = Number(name.slice(1))
          diff = !same(oe[i], ne[i])
        }
        if (diff) changed.add(ch)
      }
    }
  }

  // ---- emission of patches ---------------------------------------------------------------------------

  pub(v: View, n: Node): boolean {
    let cur: Node | null = n
    while (cur) {
      if (cur === this.root) return true
      cur = v.link(cur).p
    }
    return false
  }

  path(v: View, n: Node): string {
    const segs: string[] = []
    let cur: Node = n
    while (cur !== this.root) {
      const l = v.link(cur)
      segs.push(esc(l.k!))
      cur = l.p!
    }
    return segs.reverse().map(s => '/' + s).join('')
  }

  depthOf(v: View, n: Node): number {
    let d = 0
    let cur: Node = n
    while (cur !== this.root) {
      cur = v.link(cur).p!
      d++
    }
    return d
  }

  emit(D: View, A: View): Patch[] {
    interface Item { depth: number; coll: number; idx: number; patch: () => Patch }
    const detach: Item[] = []
    const attach: Item[] = []
    const values: Patch[] = []
    let limbo = 0
    const collIds = new Map<Coll, number>()
    const collId = (c: Coll | null): number => {
      if (!c) return 0
      let id = collIds.get(c)
      if (id === undefined) collIds.set(c, (id = collIds.size + 1))
      return id
    }
    const posCache = new Map<Coll, Map<string, number>>()
    const indexIn = (c: Coll, key: string): number => {
      let m = posCache.get(c)
      if (!m) {
        m = new Map()
        A.entries(c).forEach((e, i) => m!.set(e.key, i))
        posCache.set(c, m)
      }
      return m.get(key)!
    }
    const afterOf = (c: Coll, key: string): string | null => {
      const i = indexIn(c, key)
      return i > 0 ? A.entries(c)[i - 1].key : null
    }
    const wire = (n: ModelNode): any => {
      const o: any = { $id: n.$id }
      for (const prop of n.$t.keys as string[]) {
        const r = resolve(n.$t.props[prop])
        const v = A.leaf(n, prop)
        if (v instanceof Coll) {
          const es = A.entries(v)
          if (v.$kind === 'list') {
            o[prop] = { $list: es.filter(e => !(isModel(e.v) && this.pub(D, e.v))).map(e => ({ $id: e.key, value: isModel(e.v) ? wire(e.v) : e.v })) }
          } else if (v.$kind === 'map') {
            o[prop] = { $map: es.filter(e => !(isModel(e.v) && this.pub(D, e.v))).map(e => ({ $key: e.key, value: isModel(e.v) ? wire(e.v) : e.v })) }
          } else o[prop] = { $set: es.map(e => e.v) }
        } else if (v instanceof ModelNode) o[prop] = this.pub(D, v) ? null : wire(v)
        else {
          void r
          o[prop] = v
        }
      }
      return o
    }
    const ownerOf = (n: Node): ModelNode => {
      const p = A.link(n).p
      return p instanceof ModelNode ? p : (p as Coll).$owner
    }

    for (const m of this.linkTouched) {
      const pd = this.pub(D, m)
      const pa = this.pub(A, m)
      const ld = D.link(m)
      const la = A.link(m)
      const changed = ld.p !== la.p || ld.k !== la.k
      if (pd && (changed || !pa)) {
        if (pa) {
          const slot = limbo++
          detach.push({ depth: this.depthOf(D, m), coll: 0, idx: 0, patch: () => ({ op: 'move', from: this.path(D, m), path: `/$limbo/${slot}` }) })
          const lp = la.p
          attach.push({
            depth: this.depthOf(A, m),
            coll: collId(lp instanceof Coll ? lp : null),
            idx: lp instanceof Coll ? indexIn(lp, m.$id === la.k ? la.k! : la.k!) : 0,
            patch: () => {
              const p: any = { op: 'move', from: `/$limbo/${slot}`, path: this.path(A, m) }
              if (lp instanceof Coll) p.after = afterOf(lp, la.k!)
              return p
            },
          })
        } else {
          let gone = false
          let anc: Node | null = ld.p
          while (anc) {
            if (!this.pub(A, anc)) { gone = true; break }
            anc = D.link(anc).p
          }
          if (!gone) detach.push({ depth: this.depthOf(D, m), coll: 0, idx: 0, patch: () => ({ op: 'remove', path: this.path(D, m) }) })
        }
      } else if (pa && !pd) {
        const own = ownerOf(m)
        if (this.pub(D, own)) {
          const lp = la.p
          attach.push({
            depth: this.depthOf(A, m),
            coll: collId(lp instanceof Coll ? lp : null),
            idx: lp instanceof Coll ? indexIn(lp, la.k!) : 0,
            patch: () => {
              const p: any = { op: 'add', path: this.path(A, m), value: wire(m) }
              if (lp instanceof Coll) p.after = afterOf(lp, la.k!)
              return p
            },
          })
        }
      }
    }

    for (const c of this.collsTouched) {
      if (!this.pub(D, c) || !this.pub(A, c)) continue
      const oe = D.entries(c)
      const ne = A.entries(c)
      const oldPos = new Map<string, number>()
      oe.forEach((e, i) => oldPos.set(e.key, i))
      const prim = !isModel(ne[0]?.v) && !isModel(oe[0]?.v)
      const base = this.path(D, c)
      const baseA = this.path(A, c)
      const dc = this.depthOf(D, c) + 1
      const ac = this.depthOf(A, c) + 1
      if (prim) {
        for (const e of oe) {
          if (!ne.some(x => x.key === e.key) && !A.entries(c).some(x => x.key === e.key)) {
            detach.push({ depth: dc, coll: 0, idx: 0, patch: () => ({ op: 'remove', path: `${base}/${esc(e.key)}` }) })
          }
        }
      }
      const stay: number[] = []
      const stayNew: Entry[] = []
      ne.forEach(e => {
        const o = oe[oldPos.get(e.key) ?? -1]
        const isStay = o !== undefined && (prim || o.v === e.v)
        if (isStay) {
          stay.push(oldPos.get(e.key)!)
          stayNew.push(e)
        } else if (prim) {
          const value = e.v
          attach.push({ depth: ac, coll: collId(c), idx: indexIn(c, e.key), patch: () => ({ op: 'add', path: `${baseA}/${esc(e.key)}`, value, after: afterOf(c, e.key) }) })
        }
      })
      const keep = lis(stay)
      stayNew.forEach((e, i) => {
        const o = oe[stay[i]]
        if (!keep.has(i)) {
          const slot = limbo++
          detach.push({ depth: dc, coll: 0, idx: 0, patch: () => ({ op: 'move', from: `${base}/${esc(e.key)}`, path: `/$limbo/${slot}` }) })
          attach.push({ depth: ac, coll: collId(c), idx: indexIn(c, e.key), patch: () => ({ op: 'move', from: `/$limbo/${slot}`, path: `${baseA}/${esc(e.key)}`, after: afterOf(c, e.key) }) })
        }
        if (prim && !Object.is(o.v, e.v) && c.$kind !== 'set') values.push({ op: 'replace', path: `${baseA}/${esc(e.key)}`, value: e.v })
      })
    }

    for (const n of this.modelsTouched) {
      if (!this.pub(D, n) || !this.pub(A, n)) continue
      for (const prop of n.$touched) {
        const r = resolve(n.$t.props[prop])
        const k = r.kind === 'nullable' ? resolve(r.inner).kind : r.kind
        if (k === 'model') continue
        const ov = D.leaf(n, prop)
        const nv = A.leaf(n, prop)
        if (!Object.is(ov, nv)) values.push({ op: 'replace', path: `${this.path(A, n)}/${esc(prop)}`, value: nv })
      }
    }

    detach.sort((a, b) => b.depth - a.depth)
    attach.sort((a, b) => a.depth - b.depth || a.coll - b.coll || a.idx - b.idx)
    return [...detach.map(i => i.patch()), ...attach.map(i => i.patch()), ...values]
  }

  // ---- snapshots -------------------------------------------------------------------------------------

  snapshot(n: any): any {
    if (n instanceof ModelNode) {
      const o: any = {}
      for (const prop of n.$t.keys as string[]) o[prop] = this.snapshot(n.$v[prop])
      return o
    }
    if (n instanceof Coll) {
      if (n.$kind === 'list') return n.$entries.map(e => this.snapshot(e.v))
      if (n.$kind === 'set') return n.$entries.map(e => e.v)
      const o: any = {}
      for (const e of n.$entries) o[e.key] = this.snapshot(e.v)
      return o
    }
    return n
  }

  wireOf(n: any): any {
    if (n instanceof ModelNode) {
      const o: any = { $id: n.$id }
      for (const prop of n.$t.keys as string[]) o[prop] = this.wireOf(n.$v[prop])
      return o
    }
    if (n instanceof Coll) {
      if (n.$kind === 'list') return { $list: n.$entries.map(e => ({ $id: e.key, value: this.wireOf(e.v) })) }
      if (n.$kind === 'map') return { $map: n.$entries.map(e => ({ $key: e.key, value: this.wireOf(e.v) })) }
      return { $set: n.$entries.map(e => e.v) }
    }
    return n
  }

  // ---- computed --------------------------------------------------------------------------------------

  computed(fn: () => any): Computed {
    return new Computed(this, fn)
  }
}

// ---------------------------------------------------------------------------------------------------
// collection classes (public API)

export class ListNode extends Coll {
  private rd(): Core { this.$check(); return this.$c }
  get length(): number {
    const c = this.rd()
    c.track(this, 'len')
    return this.$entries.length
  }
  at(i: number): any {
    const c = this.rd()
    c.track(this, `p${i}`)
    return this.$entries[i]?.v
  }
  indexOf(x: any): number {
    const c = this.rd()
    c.track(this, 'order')
    return this.$entries.findIndex(e => Object.is(e.v, x))
  }
  toArray(): any[] {
    const c = this.rd()
    c.track(this, 'order')
    return this.$entries.map(e => e.v)
  }
  [Symbol.iterator](): Iterator<any> {
    return this.toArray()[Symbol.iterator]()
  }

  private wr(): Core {
    const c = this.$c
    c.assertStep()
    this.$check()
    c.touchColl(this)
    return c
  }
  private prep(c: Core, x: any, sameListOk: boolean): Entry {
    if (x === undefined || x === null) c.fail('INVALID_VALUE', 'a list does not hold null or undefined')
    if (this.$item.kind === 'model') {
      if (!isModel(x) || x.$t !== this.$item) c.fail('INVALID_VALUE', 'wrong instance type for this list')
      if (x.$parent === this && !sameListOk) c.fail('ALREADY_IN_LIST', 'the list already holds this instance')
      return { key: x.$id, v: x }
    }
    if (!primOk(this.$item, x)) c.fail('INVALID_VALUE', 'invalid list item')
    return { key: c.newId(), v: x }
  }
  private place(c: Core, items: any[]): Entry[] {
    const es = items.map(x => this.prep(c, x, false))
    for (const e of es) {
      if (isModel(e.v)) c.attach(e.v, this, e.key, this.$owner)
    }
    return es
  }
  private range(c: Core, i: number, max: number): void {
    if (!Number.isInteger(i) || i < 0 || i > max) c.fail('INVALID_VALUE', `index ${i} is out of range`)
  }
  private put(c: Core, at: number, es: Entry[]): void {
    es.forEach((e, k) => c.insertAt(this, at + k, e))
  }

  push(...items: any[]): number {
    const c = this.wr()
    const es = this.place(c, items)
    this.put(c, this.$entries.length, es)
    return this.$entries.length
  }
  unshift(...items: any[]): number {
    const c = this.wr()
    const es = this.place(c, items)
    this.put(c, 0, es)
    return this.$entries.length
  }
  insert(index: number, ...items: any[]): void {
    const c = this.wr()
    this.range(c, index, this.$entries.length)
    const es = this.place(c, items)
    this.put(c, Math.min(index, this.$entries.length), es)
  }
  pop(): any {
    const c = this.wr()
    return this.$entries.length ? c.removeAt(this, this.$entries.length - 1).v : undefined
  }
  shift(): any {
    const c = this.wr()
    return this.$entries.length ? c.removeAt(this, 0).v : undefined
  }
  splice(start: number, deleteCount?: number, ...items: any[]): any[] {
    const c = this.wr()
    const len = this.$entries.length
    const s = start < 0 ? Math.max(len + start, 0) : Math.min(start, len)
    const del = deleteCount === undefined ? len - s : Math.max(0, Math.min(deleteCount, len - s))
    const es = items.map(x => this.prep(c, x, false))
    const removed: any[] = []
    for (let k = 0; k < del; k++) removed.push(c.removeAt(this, s).v)
    for (const e of es) if (isModel(e.v)) c.attach(e.v, this, e.key, this.$owner)
    const at = Math.min(s, this.$entries.length)
    this.put(c, at, es)
    return removed
  }
  set(index: number, item: any): void {
    const c = this.wr()
    this.range(c, index, this.$entries.length - 1)
    if (this.$entries.length === 0) c.fail('INVALID_VALUE', 'index out of range')
    const e = this.prep(c, item, true)
    const cur = this.$entries[index]
    if (!isModel(e.v)) {
      if (Object.is(cur.v, e.v)) return
      const next = { key: cur.key, v: e.v }
      this.$entries[index] = next
      this.$idx.set(cur.key, next)
      c.bumpColl(this, index, index, false, [cur.key])
      return
    }
    if (cur.v === e.v) return
    let at = index
    if (e.v.$parent === this) {
      const j = this.$entries.findIndex(x => x.v === e.v)
      c.removeAt(this, j)
      if (j < index) at = index - 1
    } else {
      c.attach(e.v, this, e.key, this.$owner)
    }
    c.removeAt(this, at)
    if (e.v.$parent === this && e.v.$pkey === e.key) {
      // came from this very list: the link is re-set below
    }
    c.setLink(e.v, this, e.key)
    c.insertAt(this, at, e)
  }
  move(from: number, to: number): void {
    const c = this.wr()
    this.range(c, from, this.$entries.length - 1)
    this.range(c, to, this.$entries.length - 1)
    if (from === to) return
    const [e] = this.$entries.splice(from, 1)
    this.$entries.splice(to, 0, e)
    c.bumpColl(this, Math.min(from, to), Math.max(from, to), false, [])
  }
  swap(i: number, j: number): void {
    const c = this.wr()
    this.range(c, i, this.$entries.length - 1)
    this.range(c, j, this.$entries.length - 1)
    if (i === j) return
    const t = this.$entries[i]
    this.$entries[i] = this.$entries[j]
    this.$entries[j] = t
    c.bumpColl(this, Math.min(i, j), Math.max(i, j), false, [])
  }
  clear(): void {
    const c = this.wr()
    while (this.$entries.length) c.removeAt(this, this.$entries.length - 1)
  }
}

export class MapNode extends Coll {
  private rd(): Core { this.$check(); return this.$c }
  get size(): number {
    this.rd().track(this, 'len')
    return this.$entries.length
  }
  get(k: string): any {
    this.rd().track(this, `k:${k}`)
    return this.$idx.get(k)?.v
  }
  has(k: string): boolean {
    this.rd().track(this, `k:${k}`)
    return this.$idx.has(k)
  }
  keys(): IterableIterator<string> {
    this.rd().track(this, 'order')
    return this.$entries.map(e => e.key)[Symbol.iterator]()
  }
  values(): IterableIterator<any> {
    const c = this.rd()
    c.track(this, 'order')
    c.track(this, 'vals')
    return this.$entries.map(e => e.v)[Symbol.iterator]()
  }
  entries(): IterableIterator<[string, any]> {
    const c = this.rd()
    c.track(this, 'order')
    c.track(this, 'vals')
    return this.$entries.map(e => [e.key, e.v] as [string, any])[Symbol.iterator]()
  }
  [Symbol.iterator](): IterableIterator<[string, any]> {
    return this.entries()
  }
  forEach(fn: (v: any, k: string, m: any) => void): void {
    for (const [k, v] of this.entries()) fn(v, k, this)
  }
  private wr(): Core {
    const c = this.$c
    c.assertStep()
    this.$check()
    c.touchColl(this)
    return c
  }
  set(k: string, x: any): this {
    const c = this.wr()
    if (typeof k !== 'string') c.fail('INVALID_VALUE', 'map keys are strings')
    if (x === undefined || x === null) c.fail('INVALID_VALUE', 'a map does not hold null or undefined')
    const cur = this.$idx.get(k)
    if (this.$item.kind === 'model') {
      if (!isModel(x) || x.$t !== this.$item) c.fail('INVALID_VALUE', 'wrong instance type for this map')
      if (cur && cur.v === x) return this
      c.attach(x, this, k, this.$owner)
      const again = this.$idx.get(k)
      const e = { key: k, v: x }
      if (again) {
        const i = this.$entries.indexOf(again)
        c.setLink(again.v, null, null)
        this.$entries[i] = e
        this.$idx.set(k, e)
        c.bumpColl(this, i, i, false, [k], true)
      } else c.insertAt(this, this.$entries.length, e)
      return this
    }
    if (!primOk(this.$item, x)) c.fail('INVALID_VALUE', 'invalid map value')
    if (cur) {
      if (Object.is(cur.v, x)) return this
      const e = { key: k, v: x }
      const i = this.$entries.indexOf(cur)
      this.$entries[i] = e
      this.$idx.set(k, e)
      c.bumpColl(this, i, i, false, [k], true)
    } else c.insertAt(this, this.$entries.length, { key: k, v: x })
    return this
  }
  delete(k: string): boolean {
    const c = this.wr()
    const cur = this.$idx.get(k)
    if (!cur) return false
    c.removeAt(this, this.$entries.indexOf(cur))
    return true
  }
  clear(): void {
    const c = this.wr()
    while (this.$entries.length) c.removeAt(this, this.$entries.length - 1)
  }
}

export class SetNode extends Coll {
  private rd(): Core { this.$check(); return this.$c }
  get size(): number {
    this.rd().track(this, 'len')
    return this.$entries.length
  }
  has(v: any): boolean {
    this.rd().track(this, `k:${String(v)}`)
    return this.$idx.has(String(v))
  }
  values(): IterableIterator<any> {
    this.rd().track(this, 'order')
    return this.$entries.map(e => e.v)[Symbol.iterator]()
  }
  keys(): IterableIterator<any> {
    return this.values()
  }
  [Symbol.iterator](): IterableIterator<any> {
    return this.values()
  }
  forEach(fn: (v: any, k: any, s: any) => void): void {
    for (const v of this.values()) fn(v, v, this)
  }
  add(v: any): this {
    const c = this.$c
    c.assertStep()
    this.$check()
    if (!primOk(this.$item, v)) c.fail('INVALID_VALUE', 'invalid set value')
    c.touchColl(this)
    if (!this.$idx.has(String(v))) c.insertAt(this, this.$entries.length, { key: String(v), v })
    return this
  }
  delete(v: any): boolean {
    const c = this.$c
    c.assertStep()
    this.$check()
    c.touchColl(this)
    const e = this.$idx.get(String(v))
    if (!e) return false
    c.removeAt(this, this.$entries.indexOf(e))
    return true
  }
  clear(): void {
    const c = this.$c
    c.assertStep()
    this.$check()
    c.touchColl(this)
    while (this.$entries.length) c.removeAt(this, this.$entries.length - 1)
  }
}
