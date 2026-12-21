/**
 * Two defects found by the Opus review R2 of the core (batch D). Red until the core follows.
 *  1. An observer error on a replica (`applyBatch`): the batch is acquired, the error is the observer's, not BAD_PATCH.
 *  2. A `custom` object that calls its listener synchronously during `subscribe` (Svelte store, BehaviorSubject):
 *     assignment, rollback, construction and reception (spec/API.md section 5, choice 41 completed, choice 48).
 * Public API only.
 */
import { createContainer, CrafterError, custom, list, model, nullable, reference, str } from '../../src'
import { Board, boardRig, copyOf, replicaOf } from './fixtures'

describe('R2 defect 1: observer error on a replica', () => {
  function replicaRig(options: { onError?: (e: unknown) => void } = {}): { src: any; rep: any; seen: any[] } {
    const { c: src, batches } = boardRig()
    lastBatches.set(src, batches)
    const rep: any = options.onError
      ? createContainer(Board, { hydration: copyOf(src.getHydration()), origin: 'r', onError: options.onError })
      : replicaOf(Board, src)
    const seen: any[] = []
    rep.subscribe((b: any) => seen.push(b))
    return { src, rep, seen }
  }
  const armed = (rep: any, boom: Error): void => {
    rep.autorun(() => { if (rep.root.name === 'boom') throw boom })
  }

  it('without onError: the batch is acquired and the observer error comes out as is, not BAD_PATCH', () => {
    const { src, rep, seen } = replicaRig()
    const boom = new Error('observer boom')
    armed(rep, boom)
    src.transaction((r: any) => { r.name = 'boom' })
    let thrown: any
    try { rep.applyBatch(copyOf(sentBatch(src))) } catch (e) { thrown = e }
    expect(thrown).toBe(boom)
    expect(rep.batchId).toBe(1)
    expect(rep.root.name).toBe('boom')
    expect(seen).toHaveLength(1)
  })

  it('without onError: the next batch is accepted (no BATCH_GAP)', () => {
    const { src, rep } = replicaRig()
    armed(rep, new Error('observer boom'))
    src.transaction((r: any) => { r.name = 'boom' })
    expect(() => rep.applyBatch(copyOf(sentBatch(src)))).toThrow('observer boom')
    src.transaction((r: any) => { r.name = 'fine' })
    expect(() => rep.applyBatch(copyOf(sentBatch(src)))).not.toThrow()
    expect(rep.batchId).toBe(2)
    expect(rep.root.name).toBe('fine')
  })

  it('with onError: the error goes to onError and applyBatch does not throw', () => {
    const errors: unknown[] = []
    const { src, rep } = replicaRig({ onError: e => errors.push(e) })
    const boom = new Error('observer boom')
    armed(rep, boom)
    src.transaction((r: any) => { r.name = 'boom' })
    expect(() => rep.applyBatch(copyOf(sentBatch(src)))).not.toThrow()
    expect(errors).toEqual([boom])
    expect(rep.batchId).toBe(1)
    expect(rep.root.name).toBe('boom')
  })

  it('several observer errors on a replica come together as one AggregateError, batch acquired', () => {
    const { src, rep } = replicaRig()
    rep.autorun(() => { if (rep.root.name === 'boom') throw new Error('one') })
    rep.autorun(() => { if (rep.root.name === 'boom') throw new Error('two') })
    src.transaction((r: any) => { r.name = 'boom' })
    let thrown: any
    try { rep.applyBatch(copyOf(sentBatch(src))) } catch (e) { thrown = e }
    expect(thrown.constructor.name).toBe('AggregateError')
    expect(thrown.errors.map((e: Error) => e.message)).toEqual(['one', 'two'])
    expect(rep.batchId).toBe(1)
  })
})

/** The last batch the producer sealed (recorded by the subscriber installed in `replicaRig`). */
const lastBatches = new WeakMap<object, any[]>()
function sentBatch(src: any): any {
  const all = lastBatches.get(src)!
  return all[all.length - 1]
}

interface State { n: number }

class Sync {
  static all: Sync[] = []
  /** when set, `subscribe` signals this state instead of the object's own */
  static forced: State | null = null
  n = 0
  listeners = new Set<(s: State) => void>()
  hydrateCalls: State[] = []
  constructor() { Sync.all.push(this) }
  hydrate(s: State): void { this.hydrateCalls.push(s); this.n = s.n }
  subscribe(listener: (s: State) => void): () => void {
    this.listeners.add(listener)
    listener(Sync.forced ?? { n: this.n }) // synchronous, like a Svelte store or a BehaviorSubject
    return () => { this.listeners.delete(listener) }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

const Panel = model('Panel', { title: str, a: custom('Sync', Sync) })
const Row = model('Row', { p: custom('Sync', Sync) })
const Table = model('Table', { rows: list(Row) })
const stateOf = (n: number): any => ({ $custom: 'Sync', state: { n } })

beforeEach(() => { Sync.all = []; Sync.forced = null })

function panelRig(): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(Panel, { input: { title: 't', a: stateOf(1) } as any, inverse: true })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}
const knownN = (c: any): number => (c.getSnapshot(c.root) as any).a.state.n

describe('R2 defect 2: a custom object that signals synchronously during subscribe', () => {
  it('(a) assignment: the state B signals during subscribe is the known state, one replace in the batch', () => {
    const { c, root, batches } = panelRig()
    const B = new Sync()
    B.n = 2
    c.transaction(() => { root.a = B })
    expect(root.a).toBe(B)
    expect(knownN(c)).toBe(2)
    expect(c.batchId).toBe(1)
    expect(batches).toHaveLength(1)
    const reps = batches[0].patches.filter((p: any) => p.op === 'replace')
    expect(reps).toHaveLength(1)
    expect(reps[0].value).toEqual(stateOf(2))
    expect(batches[0].inverse).toEqual([{ op: 'replace', path: reps[0].path, value: stateOf(1) }])
  })

  it('(b) rollback: A signals its current state while resubscribed, nothing is written, A is back to the old state', () => {
    const { c, root, batches } = panelRig()
    const A: Sync = root.a
    const B = new Sync()
    B.n = 2
    expect(() => c.transaction(() => {
      root.a = B
      A.set(7) // A is detached: its state moves while nobody listens
      throw new Error('refused')
    })).toThrow('refused')
    expect(root.a).toBe(A)
    expect(knownN(c)).toBe(1)
    expect(A.hydrateCalls[A.hydrateCalls.length - 1]).toEqual({ n: 1 })
    expect(A.n).toBe(1)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(A.listeners.size).toBe(1)
    expect(B.listeners.size).toBe(0)
    // the container still works after the rollback
    c.transaction(() => { A.set(3) })
    expect(c.batchId).toBe(1)
    expect(knownN(c)).toBe(3)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: batches[0].patches[0].path, value: stateOf(3) }])
  })

  it('(c) construction: the state signalled during subscribe is the known state, no batch', () => {
    Sync.forced = { n: 9 }
    const { c, batches } = panelRig()
    expect(knownN(c)).toBe(9)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  it('(c) reception: a replica that builds the object takes the state it signals, with no outgoing patch', () => {
    const c: any = createContainer(Table, { input: { rows: [] } as any })
    const rep = replicaOf(Table, c)
    const sent: any[] = []
    c.subscribe((b: any) => sent.push(b))
    const seen: any[] = []
    rep.subscribe((b: any) => seen.push(b))
    c.transaction((r: any) => { r.rows.push(c.create(Row, { p: stateOf(5) } as any)) })
    Sync.forced = { n: 8 }
    expect(() => rep.applyBatch(copyOf(sent[0]))).not.toThrow()
    expect((rep.getSnapshot(rep.root) as any).rows[0].p.state.n).toBe(8)
    expect(rep.batchId).toBe(1)
    expect(seen).toHaveLength(1)
    expect(seen[0].patches).toEqual(sent[0].patches)
  })
})

describe('fifth decision: one custom object, one field; share through a reference to a model holding it', () => {
  const Twin = model('Twin', { a: custom('Sync', Sync), b: nullable(custom('Sync', Sync)) })
  const Gauge = model('Gauge', { probe: custom('Sync', Sync) })
  const Dash = model('Dash', { gauges: list(Gauge), left: reference(Gauge, { onDelete: 'nullify' }), right: reference(Gauge, { onDelete: 'nullify' }) })
  const dashRig = (): { c: any; root: any; batches: any[] } => {
    const c: any = createContainer(Dash, { input: { gauges: [{ probe: stateOf(1) }] } as any })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    return { c, root: c.root, batches }
  }

  it('the CUSTOM_ALREADY_ATTACHED message tells to share through a reference to a model holding the custom field', () => {
    const c: any = createContainer(Twin, { input: { a: stateOf(1) } as any })
    let thrown: any
    try { c.transaction((r: any) => { r.b = r.a }) } catch (e) { thrown = e }
    expect(thrown).toBeInstanceOf(CrafterError)
    expect(thrown.code).toBe('CUSTOM_ALREADY_ATTACHED')
    expect(thrown.message).toMatch(/reference/i)
    expect(thrown.message).toMatch(/model/i)
  })

  it('two fields referencing one model that holds the custom field: one object, one subscription, one signal', () => {
    const { c, root, batches } = dashRig()
    const gauge = root.gauges.at(0)
    c.transaction((r: any) => { r.left = gauge; r.right = gauge })
    expect(root.left.probe).toBe(root.right.probe)
    expect(Sync.all).toHaveLength(1)
    const probe: Sync = gauge.probe
    expect(probe.listeners.size).toBe(1)
    const before = batches.length
    c.transaction(() => { probe.set(4) })
    expect(batches).toHaveLength(before + 1)
    expect(batches[before].patches).toHaveLength(1)
    expect(batches[before].patches[0].value).toEqual(stateOf(4))
    expect(root.left.probe.n).toBe(4)
    expect(root.right.probe.n).toBe(4)
  })

  it('a replica rebuilds one object for the shared model, and follows its signals', () => {
    const { c, root, batches } = dashRig()
    c.transaction((r: any) => { r.left = r.gauges.at(0); r.right = r.gauges.at(0) })
    const rep = replicaOf(Dash, c)
    expect(Sync.all).toHaveLength(2) // one on the source, one on the replica
    expect(rep.root.left.probe).toBe(rep.root.right.probe)
    expect(rep.root.left.probe.listeners.size).toBe(1)
    c.transaction(() => { root.gauges.at(0).probe.set(6) })
    rep.applyBatch(copyOf(batches[batches.length - 1]))
    expect(Sync.all).toHaveLength(2)
    expect(rep.root.left.probe.n).toBe(6)
    expect(rep.root.right.probe).toBe(rep.root.left.probe)
  })
})
