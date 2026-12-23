/**
 * "The owner of the model" (spec/RAVIOLI-NEXT.md, rules CO1 to CO9; Crafter side: `packages/crafter/spec/API.md`, choice 74, OW1 to
 * OW13). The reproduction of the defect (`dd046d9`: a `custom` object changed outside an action changes the state of the instance
 * with no step and no journal line) is tests 1 to 3, with the expectations of the contract: Ravioli creates its container with
 * `owned: true`, so the signal outside an acceptor is refused with `WRITE_OUTSIDE_STEP`, the object is given the state of the model
 * back, and nothing moves. Written before the code; red where the option is missing (the list of the contract says which; a green
 * test here is a guard of the lot).
 *
 * Rig: `createContainer` of `queue-rig.ts`; a `Gauge` (`set(n)` sets and signals, `hydrate` records its calls), a `Panel` with
 * `title`, `hits`, a `gauge` field, a nullable `spare` field of the same class and a nullable `child` node that holds a third one;
 * a journal sink and a batch listener. `expectNoSilentChange` (the helper of the reproduction) is asserted at the end of every
 * test: a changed state at the same `stepId` with no new journal line never happens.
 */
import { CrafterError, custom, getSnapshot, model, nullable, num, str } from '@warfog/crafter'
import { build, createContainer, refuse, settle } from './queue-rig'
import { all } from './step-rig'
import type { Run as BuiltRun } from './queue-rig'
import { crafterContainer, persist, rejected } from './awaited-rig'
import type { Write } from './awaited-rig'

interface GState { n: number }

class Gauge {
  n = 0
  listeners = new Set<(s: GState) => void>()
  hydrateCalls: GState[] = []
  hydrateThrows: unknown = undefined
  /** its own channel towards the application (CO5); never the listener of `subscribe` */
  onInput: ((s: GState) => void) | undefined
  /** timer-like object (CO6): each tick signals a new state; what its listener throws is caught */
  timer: ReturnType<typeof setInterval> | undefined
  ticks = 0
  caught: unknown[] = []
  nAfterTick: number[] = []
  hydrate(s: GState): void {
    this.hydrateCalls.push(s)
    this.n = s.n
    if (this.hydrateThrows !== undefined) throw this.hydrateThrows
  }
  subscribe(listener: (s: GState) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  /** the mutating method: it signals the change */
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
  /** a change by itself, told to the application by its own channel */
  selfChange(n: number): void {
    this.n = n
    if (this.onInput !== undefined) this.onInput({ n })
  }
  startTicking(): void {
    this.timer = setInterval(() => {
      this.ticks++
      try { this.set(100 + this.ticks) } catch (e) { this.caught.push(e) }
      this.nAfterTick.push(this.n)
    }, 10)
  }
  stopTicking(): void {
    if (this.timer !== undefined) clearInterval(this.timer)
  }
}

const Child = model('Child', { gauge: custom('Gauge', Gauge) })
const Panel = model('Panel', {
  title: str,
  hits: num,
  gauge: custom('Gauge', Gauge),
  spare: nullable(custom('Gauge', Gauge)),
  child: nullable(Child),
})

const stateOf = (n: number): any => ({ $custom: 'Gauge', state: { n } })
const input = (): any => ({ title: 't0', hits: 0, gauge: stateOf(1), spare: stateOf(2), child: { gauge: stateOf(3) } })

interface Ctx { gauge: Gauge }

/** The base factory: `hit`, `setGauge` (the gauge given by the payload), a group that is refused, a proposal with no net change. */
const base = (): any =>
  createContainer(Panel)
    .addAcceptor('hit', { mutator: (m: any) => { m.hits++ } })
    .addAcceptor('setGauge', {
      condition: (_m: any, p: GState) => p.n >= 0 || refuse('NEGATIVE'),
      mutator: (m: any, p: GState) => { m.gauge.set(p.n) },
    })
    .addAcceptor('never', { condition: () => refuse('NEVER'), mutator: () => undefined })
    .addAcceptor('noop', { mutator: () => undefined })
    .addAcceptor('dropSpare', { mutator: (m: any) => { m.spare = null } })
    .addAcceptor('dropChild', { mutator: (m: any) => { m.child = null } })
    .addActions({
      hit: () => [{ type: 'hit' }],
      setGauge: (state: GState) => [{ type: 'setGauge', payload: state }],
      group: () => [all({ type: 'setGauge', payload: { n: 8 } }, { type: 'never' })],
      never: () => [{ type: 'never' }],
      nothing: () => [{ type: 'noop' }],
      dropSpare: () => [{ type: 'dropSpare' }],
      dropChild: () => [{ type: 'dropChild' }],
      raw: (...items: any[]) => items,
    })

interface StartOptions {
  /** true: collect the errors told to `onError`; a function: collect them and call it */
  onError?: boolean | ((e: unknown) => void)
  /** called by the journal sink after the line is kept */
  sink?: (outcome: any) => void
  /** more options of `create` (given through any) */
  create?: any
}

interface Run {
  f: any
  journal: any[]
  batches: any[]
  errors: any[]
  gauge: Gauge
  stepped(): any[]
}

function start(options: StartOptions = {}, extra: (factory: any, ctx: Ctx) => any = x => x): Run {
  const ctx = { gauge: undefined } as unknown as Ctx
  const journal: any[] = []
  const errors: any[] = []
  const factory = extra(base(), ctx)
  const given: any = {
    journal: (o: any) => { journal.push(o); if (options.sink !== undefined) options.sink(o) },
    ...options.create,
  }
  if (options.onError !== undefined && options.onError !== false) {
    given.onError = (e: unknown) => { errors.push(e); if (typeof options.onError === 'function') options.onError(e) }
  }
  const built: BuiltRun = build(factory, input(), given)
  const f = built.f
  ctx.gauge = f.model.gauge
  const batches: any[] = []
  f.container.subscribe((b: any) => { batches.push(b) })
  return { f, journal, batches, errors, gauge: f.model.gauge, stepped: () => journal.filter(o => o.status === 'stepped') }
}

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v))

const probe = (r: Run): any => ({
  snapshot: copy(r.f.container.getSnapshot()),
  stepId: r.f.stepId,
  batchId: r.f.container.batchId,
  journalLines: r.journal.length,
  batches: r.batches.length,
  controlStates: [...r.f.controlStates],
  lastProposal: r.f.lastProposal,
  representation: copy(getSnapshot(r.f.representation)),
})

function verdict(before: any, after: any): string {
  return `BEFORE ${JSON.stringify(before.snapshot)} step ${before.stepId} lines ${before.journalLines}\nAFTER  ${JSON.stringify(after.snapshot)} step ${after.stepId} lines ${after.journalLines}`
}

/** the rule: a changed state at the same stepId with no new journal line must not happen */
function expectNoSilentChange(before: any, after: any): void {
  const stateChanged = JSON.stringify(before.snapshot) !== JSON.stringify(after.snapshot)
  const silent = stateChanged && after.stepId === before.stepId && after.journalLines === before.journalLines
  expect({ silent, trace: verdict(before, after) }).toEqual({ silent: false, trace: verdict(before, after) })
}

/** Nothing of the instance moved: the state, the numbers, the control states, `lastProposal`, the journal, the batches, the representation. */
function expectUnchanged(before: any, after: any): void {
  expect(after.snapshot).toEqual(before.snapshot)
  expect(after.stepId).toBe(before.stepId)
  expect(after.batchId).toBe(before.batchId)
  expect(after.journalLines).toBe(before.journalLines)
  expect(after.batches).toBe(before.batches)
  expect(after.controlStates).toEqual(before.controlStates)
  expect(after.lastProposal).toBe(before.lastProposal)
  expect(after.representation).toEqual(before.representation)
}

function thrownBy(fn: () => unknown): any {
  try { fn() } catch (e) { return e }
  return undefined
}

function expectRefusal(e: any): void {
  expect(e).toBeInstanceOf(CrafterError)
  expect(e.code).toBe('WRITE_OUTSIDE_STEP')
}

/** A step of the call: one more hit, one more number, one more journal line, one more batch. */
function expectOneStep(before: any, after: any): void {
  expect(after.snapshot.hits).toBe(before.snapshot.hits + 1)
  expect(after.stepId).toBe(before.stepId + 1)
  expect(after.journalLines).toBe(before.journalLines + 1)
  expect(after.batches).toBe(before.batches + 1)
  expect(after.snapshot.gauge).toEqual(before.snapshot.gauge)
}

/** The assertions of test 1: the signal at rest is refused and nothing moves. */
async function expectRefusedAtRest(r: Run): Promise<void> {
  await r.f.actions.hit()
  const before = probe(r)
  const base0 = r.gauge.hydrateCalls.length
  const error = thrownBy(() => r.gauge.set(42))
  expectRefusal(error)
  const after = probe(r)
  expectUnchanged(before, after)
  expect(r.gauge.n).toBe(1)
  expect(r.gauge.hydrateCalls).toHaveLength(base0 + 1)
  expect(r.gauge.hydrateCalls[base0]).toEqual({ n: 1 })
  expectNoSilentChange(before, after)
}

const boom = new Error('boom')
const down = new Error('the database is down')

beforeEach(() => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined)
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

describe('a custom object modified outside any action', () => {
  // 1
  it('1. application code calls gauge.set(42) when nothing runs: the call throws WRITE_OUTSIDE_STEP; the snapshot, stepId, batchId, lastProposal, the journal and the batches received are those of before; gauge.n is 1 again (CO2)', async () => {
    await expectRefusedAtRest(start())
  })

  // 2
  it('2. from the do of a step reaction: the step of the call stands (hits + 1, stepId + 1, one more journal line, one more batch); the gauge is unchanged in the snapshot and on the object; the error is the reaction\'s: with onError it receives WRITE_OUTSIDE_STEP once and the promise resolves, without it the promise of the call rejects with it (CO3)', async () => {
    let armed = false
    const reaction = (x: any): any => x.addStepReaction({ runOnInit: false, do: ({ data }: any) => { if (armed) data.gauge.set(77) } })
    const told = start({ onError: true }, reaction)
    await told.f.actions.hit()
    let before = probe(told)
    armed = true
    await told.f.actions.hit() // resolves
    let after = probe(told)
    expectOneStep(before, after)
    expect(told.gauge.n).toBe(1)
    expect(told.errors).toHaveLength(1)
    expectRefusal(told.errors[0])
    expectNoSilentChange(before, after)

    armed = false
    const bare = start({}, reaction)
    await bare.f.actions.hit()
    before = probe(bare)
    armed = true
    const error = await rejected(bare.f.actions.hit())
    expectRefusal(error)
    after = probe(bare)
    expectOneStep(before, after)
    expect(bare.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
  })

  // 3
  it('3. from an autorun of instance.container woken by a step: stepId + 1, one more journal line, one more batch; the error told once, as in 2; no batch arrives later (CO3)', async () => {
    const r = start({ onError: true })
    await r.f.actions.hit()
    let armed = false
    r.f.container.autorun(() => {
      const hits = r.f.model.hits
      if (armed && hits > 0) r.gauge.set(100 + hits)
    })
    const before = probe(r)
    armed = true
    await r.f.actions.hit()
    const after = probe(r)
    expectOneStep(before, after)
    expect(r.errors).toHaveLength(1)
    expectRefusal(r.errors[0])
    expect(r.gauge.n).toBe(1)
    await settle()
    expect(probe(r).batches).toBe(before.batches + 1)
    expect(probe(r).batchId).toBe(before.batchId + 1)
    expectNoSilentChange(before, probe(r))

    // without onError: the promise of the call rejects with the same refusal
    const bare = start()
    await bare.f.actions.hit()
    let armedBare = false
    bare.f.container.autorun(() => {
      const hits = bare.f.model.hits
      if (armedBare && hits > 0) bare.gauge.set(100 + hits)
    })
    const beforeBare = probe(bare)
    armedBare = true
    expectRefusal(await rejected(bare.f.actions.hit()))
    expectOneStep(beforeBare, probe(bare))
  })

  // 4
  it('4. in a mutator gauge.set(7) is a write of the step: its batch carries the replace of the gauge, stepId + 1, one journal line; in a group whose second member is refused the gauge is given its state back and no step is taken (CO4)', async () => {
    const r = start()
    const before = probe(r)
    await r.f.actions.setGauge({ n: 7 })
    const after = probe(r)
    expect(after.stepId).toBe(before.stepId + 1)
    expect(after.journalLines).toBe(before.journalLines + 1)
    expect(r.stepped()).toHaveLength(1)
    expect(r.batches).toHaveLength(1)
    expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: stateOf(7) }])
    expect(after.snapshot.gauge).toEqual(stateOf(7))
    expect(r.gauge.n).toBe(7)
    expectNoSilentChange(before, after)

    const mid = probe(r)
    const calls = r.gauge.hydrateCalls.length
    await r.f.actions.group()
    const end = probe(r)
    expect(r.f.lastProposal.status).toBe('rejected')
    expect(end.stepId).toBe(mid.stepId)
    expect(end.snapshot).toEqual(mid.snapshot)
    expect(end.batches).toBe(mid.batches)
    expect(end.batchId).toBe(mid.batchId)
    expect(r.gauge.n).toBe(7)
    expect(r.gauge.hydrateCalls.length).toBeGreaterThan(calls) // given its state back
    expect(r.gauge.hydrateCalls[r.gauge.hydrateCalls.length - 1]).toEqual({ n: 7 })
    expectNoSilentChange(mid, end)
  })

  // 5
  it('5. from an action function and from isAllowed: the call throws WRITE_OUTSIDE_STEP (an isAsync action: its promise rejects); no record, no journal line, nothing queued (CO3)', async () => {
    const r = start({}, (x, ctx) => x.addActions({
      poke: () => { ctx.gauge.set(9); return [{ type: 'hit' }] },
      guarded: { isAllowed: () => { ctx.gauge.set(9); return true }, action: () => [{ type: 'hit' }] },
      slow: { isAsync: true, action: async () => { ctx.gauge.set(9); return [{ type: 'hit' }] } },
    }))
    await r.f.actions.hit()
    const before = probe(r)
    expectRefusal(thrownBy(() => r.f.actions.poke()))
    expectRefusal(thrownBy(() => r.f.actions.guarded()))
    expectRefusal(await rejected(r.f.actions.slow()))
    await settle()
    const after = probe(r)
    expectUnchanged(before, after) // no record: lastProposal and the journal did not move
    expect(r.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
    // nothing is stuck behind them
    await r.f.actions.hit()
    expect(probe(r).stepId).toBe(before.stepId + 1)
  })

  // 6
  it('6. from the when of a reaction, and from a runOnInit reaction at creation: an error of the reaction; create returns the instance, stepId is 0, no batch (CO3; S16)', async () => {
    // the when of a reaction that runs at creation
    const inWhen = start({ onError: true }, x => x.addStepReaction({ when: ({ data }: any) => { data.gauge.set(5); return true }, do: () => undefined }))
    expect(inWhen.errors).toHaveLength(1)
    expectRefusal(inWhen.errors[0])
    expect(inWhen.f.stepId).toBe(0)
    expect(inWhen.f.container.batchId).toBe(0)
    expect(inWhen.journal).toHaveLength(0)
    expect(inWhen.gauge.n).toBe(1)
    expect(inWhen.f.container.getSnapshot().gauge).toEqual(stateOf(1))
    // the do of a runOnInit reaction
    const inDo = start({ onError: true }, x => x.addStepReaction({ do: ({ data }: any) => { data.gauge.set(6) } }))
    expect(inDo.errors).toHaveLength(1)
    expectRefusal(inDo.errors[0])
    expect(inDo.f.stepId).toBe(0)
    expect(inDo.f.container.batchId).toBe(0)
    expect(inDo.gauge.n).toBe(1)
    // the when of a reaction, at a later step: an error of the reaction, the step stands
    let armed = false
    const later = start({ onError: true }, x => x.addStepReaction({ runOnInit: false, when: ({ data }: any) => { if (armed) data.gauge.set(8); return false }, do: () => undefined }))
    await later.f.actions.hit()
    const before = probe(later)
    armed = true
    await later.f.actions.hit()
    const after = probe(later)
    expectOneStep(before, after)
    expect(later.errors).toHaveLength(1)
    expectRefusal(later.errors[0])
    expectNoSilentChange(before, after)
  })

  // 7
  it('7. from the do of an awaited reaction while its step is held: the step is undone whole: the record is \'undone\', the model and stepId are those of before the call, and the error told is the WRITE_OUTSIDE_STEP, never STEP_NOT_UNDONE (CO3; U6, U7)', async () => {
    const r = start({ onError: true }, x => x.addStepReaction({
      awaited: true,
      runOnInit: false,
      do: ({ data }: any) => { data.gauge.set(5); return new Promise<void>(() => undefined) },
    }))
    const before = probe(r)
    void r.f.actions.hit() // not awaited: today the thenable never settles, and the test must fail on its assertions, not on a timeout
    await settle()
    expect(r.f.lastProposal.status).toBe('undone')
    const after = probe(r)
    expect(after.snapshot).toEqual(before.snapshot)
    expect(after.stepId).toBe(before.stepId)
    expect(after.batches).toBe(before.batches)
    expect(r.gauge.n).toBe(1)
    expect(r.errors.some(e => e instanceof CrafterError && e.code === 'WRITE_OUTSIDE_STEP')).toBe(true)
    expect(r.errors.some(e => e !== undefined && e !== null && e.code === 'STEP_NOT_UNDONE')).toBe(false)
    expect(r.journal.filter(o => o.status === 'stepped')).toHaveLength(0)
    expectNoSilentChange(before, after)
  })

  // 8
  it('8. application code calls gauge.set while a step is held (the thenable of its awaited reaction pending): the call throws; in one run the thenable is then rejected and the step is undone whole, with no STEP_NOT_UNDONE; in another it is fulfilled and the step is journaled stepped, with one batch (CO7)', async () => {
    const failing: Write[] = []
    const one = start({ onError: true }, x => x.addStepReaction(persist(failing)))
    const before = probe(one)
    void one.f.actions.hit()
    await settle()
    expect(failing).toHaveLength(1) // the step is held
    expectRefusal(thrownBy(() => one.gauge.set(5)))
    expect(one.gauge.n).toBe(1)
    failing[0].fail(down)
    await settle()
    expect(one.f.lastProposal.status).toBe('undone')
    const after = probe(one)
    expect(after.snapshot).toEqual(before.snapshot)
    expect(after.stepId).toBe(before.stepId)
    expect(one.errors).toContain(down)
    expect(one.errors.some(e => e !== undefined && e !== null && e.code === 'STEP_NOT_UNDONE')).toBe(false)
    expect(one.stepped()).toHaveLength(0)
    expectNoSilentChange(before, after)

    const passing: Write[] = []
    const two = start({ onError: true }, x => x.addStepReaction(persist(passing)))
    const beforeTwo = probe(two)
    void two.f.actions.hit()
    await settle()
    expectRefusal(thrownBy(() => two.gauge.set(5)))
    passing[0].done()
    await settle()
    expect(two.f.lastProposal.status).toBe('stepped')
    expect(two.stepped()).toHaveLength(1)
    expect(two.batches).toHaveLength(1)
    expect(two.batches[0].patches).toEqual([{ op: 'replace', path: '/hits', value: 1 }])
    expect(two.errors).toHaveLength(0)
    const afterTwo = probe(two)
    expect(afterTwo.stepId).toBe(beforeTwo.stepId + 1)
    expect(afterTwo.snapshot.gauge).toEqual(stateOf(1))
    expectNoSilentChange(beforeTwo, afterTwo)
  })

  // 9
  it('9. from a batch listener and from a tracker of instance.container, and from a computed read when nothing runs (get() throws): the state is as the step left it (CO3)', async () => {
    // a batch listener
    let armed = false
    const listened = start({ onError: true })
    listened.f.container.subscribe(() => { if (armed) listened.gauge.set(8) })
    await listened.f.actions.hit()
    let before = probe(listened)
    armed = true
    await listened.f.actions.hit()
    let after = probe(listened)
    expectOneStep(before, after)
    expect(listened.errors).toHaveLength(1)
    expectRefusal(listened.errors[0])
    expect(listened.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
    // a tracker
    armed = false
    const tracked = start({ onError: true })
    const tracker = tracked.f.container.tracker(() => { if (armed) tracked.gauge.set(9) })
    tracker.track(() => tracked.f.model.hits)
    await tracked.f.actions.hit()
    before = probe(tracked)
    armed = true
    tracker.track(() => tracked.f.model.hits)
    await tracked.f.actions.hit()
    after = probe(tracked)
    expectOneStep(before, after)
    expect(tracked.errors).toHaveLength(1)
    expectRefusal(tracked.errors[0])
    expect(tracked.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
    // the function of a computed, read when nothing runs
    const read = start()
    await read.f.actions.hit()
    before = probe(read)
    const comp = read.f.container.computed(() => { read.gauge.set(5); return 1 })
    expectRefusal(thrownBy(() => comp.get()))
    after = probe(read)
    expectUnchanged(before, after)
    expect(read.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
  })

  // 10
  it('10. from a transformation of the representation: it fails with WRITE_OUTSIDE_STEP, the step stands and the representation is as it was (V21); from a reader of the representation: an error of the reader (V23) (CO3)', async () => {
    let armed = false
    const shown = start({ onError: true }, x => x.setRepresentation(({ data }: any) => {
      if (armed) data.gauge.set(5)
      return { title: data.title, hits: data.hits }
    }))
    await shown.f.actions.hit()
    expect(shown.f.representation.hits).toBe(1)
    let before = probe(shown)
    armed = true
    await shown.f.actions.hit()
    let after = probe(shown)
    expectOneStep(before, after)
    expect(shown.errors).toHaveLength(1)
    expectRefusal(shown.errors[0])
    expect(after.representation).toEqual(before.representation) // as it was: the failed run shows nothing
    expect(shown.gauge.n).toBe(1)
    expectNoSilentChange(before, after)

    armed = false
    const read = start({ onError: true }, x => x.setRepresentation(({ data }: any) => ({ title: data.title, hits: data.hits })))
    read.f.representationContainer.autorun(() => { void read.f.representation.hits; if (armed) read.gauge.set(5) })
    await read.f.actions.hit()
    before = probe(read)
    armed = true
    await read.f.actions.hit()
    after = probe(read)
    expectOneStep(before, after)
    expect(read.errors).toHaveLength(1)
    expectRefusal(read.errors[0])
    expect(after.representation.hits).toBe(2) // the representation is written, the reader is the one that failed
    expect(read.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
  })

  // 11
  it('11. from the journal sink and from onError: told as an error thrown there; the queue does not stall: the next action steps (CO3; S9)', async () => {
    // the journal sink
    let armed = false
    const sunk: Run = start({ onError: true, sink: () => { if (armed) sunk.gauge.set(5) } })
    await sunk.f.actions.hit()
    let before = probe(sunk)
    armed = true
    await sunk.f.actions.hit()
    let after = probe(sunk)
    expectOneStep(before, after)
    expect(sunk.errors).toHaveLength(1)
    expectRefusal(sunk.errors[0])
    expect(sunk.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
    armed = false
    await sunk.f.actions.hit()
    expect(probe(sunk).stepId).toBe(after.stepId + 1)

    // onError: a reaction throws, and onError itself signals; what it threw rejects the promise (S15)
    let armedError = false
    const failing: Run = start(
      { onError: () => { if (armedError) failing.gauge.set(6) } },
      x => x.addStepReaction({ runOnInit: false, do: () => { if (armedError) throw boom } }),
    )
    await failing.f.actions.hit()
    before = probe(failing)
    armedError = true
    const error = await rejected(failing.f.actions.hit())
    expectRefusal(error)
    after = probe(failing)
    expectOneStep(before, after)
    expect(failing.gauge.n).toBe(1)
    expectNoSilentChange(before, after)
    armedError = false
    await failing.f.actions.hit()
    expect(probe(failing).stepId).toBe(after.stepId + 1)
  })

  // 12
  it('12. an object that ticks (fake timers; 50 ticks, each a new state signalled, the object catching what its listener throws): 50 refusals; the snapshot, stepId, batchId and the journal never move and gauge.n is the model\'s after each tick; an action called afterwards steps, and its batch carries its own patch only (CO6)', async () => {
    const r = start()
    await r.f.actions.hit()
    const before = probe(r)
    const batchesBefore = r.batches.length
    ;(jest as any).useFakeTimers({ doNotFake: ['performance'] }) // jest 28 runtime; the installed typings predate the option
    r.gauge.startTicking()
    jest.advanceTimersByTime(500)
    r.gauge.stopTicking()
    jest.useRealTimers()
    expect(r.gauge.ticks).toBe(50)
    expect(r.gauge.caught).toHaveLength(50)
    for (const e of r.gauge.caught) expectRefusal(e)
    expect(r.gauge.nAfterTick).toEqual(Array.from({ length: 50 }, () => 1))
    const after = probe(r)
    expectUnchanged(before, after)
    expectNoSilentChange(before, after)
    await r.f.actions.hit()
    expect(r.batches).toHaveLength(batchesBefore + 1)
    expect(r.batches[r.batches.length - 1].patches).toEqual([{ op: 'replace', path: '/hits', value: 2 }])
    expect(probe(r).stepId).toBe(before.stepId + 1)
  })

  // 13
  it('13. the normal path: the object changes by itself and calls onInput; the application calls an action with that state; the mutator calls write: nothing is thrown, one step, one journal line whose proposal carries the state, one batch with one replace; a mirror (A2-F7) fed by subscribe has the same snapshot (CO5)', async () => {
    const r = start()
    const mirror: any = crafterContainer(Panel, { hydration: copy(r.f.container.getHydration()), origin: 'm' } as any)
    const mirrorErrors: unknown[] = []
    r.f.container.subscribe((b: any) => { try { mirror.applyBatch(copy(b)) } catch (e) { mirrorErrors.push(e) } })
    r.gauge.onInput = s => { void r.f.actions.setGauge(s) }
    const before = probe(r)
    const calls = r.gauge.hydrateCalls.length
    expect(() => r.gauge.selfChange(5)).not.toThrow()
    await settle()
    const after = probe(r)
    expect(after.stepId).toBe(before.stepId + 1)
    expect(r.stepped()).toHaveLength(1)
    expect(after.journalLines).toBe(before.journalLines + 1)
    const line = r.stepped()[0]
    expect(line.accepted).toHaveLength(1)
    expect(line.accepted[0].mutation.type).toBe('setGauge')
    expect(line.accepted[0].mutation.payload).toEqual({ n: 5 })
    expect(r.batches).toHaveLength(1)
    expect(r.batches[0].patches).toEqual([{ op: 'replace', path: '/gauge', value: stateOf(5) }])
    expect(r.gauge.hydrateCalls).toHaveLength(calls)
    expect(mirrorErrors).toEqual([])
    expect(mirror.getSnapshot()).toEqual(r.f.container.getSnapshot())
    expect(mirror.batchId).toBe(r.f.container.batchId)
    expectNoSilentChange(before, after)
  })

  // 14
  it('14. the normal path, not accepted: the condition of the acceptor says no: the record is rejected and journaled, the model is unchanged; the application calls hydrate with a copy of the state of the snapshot: the object is back, nothing is thrown, no batch (CO5)', async () => {
    const r = start()
    r.gauge.onInput = s => { void r.f.actions.setGauge(s) }
    const before = probe(r)
    expect(() => r.gauge.selfChange(-5)).not.toThrow()
    await settle()
    expect(r.f.lastProposal.status).toBe('rejected')
    expect(r.journal[r.journal.length - 1].status).toBe('rejected')
    const mid = probe(r)
    expect(mid.snapshot).toEqual(before.snapshot)
    expect(mid.stepId).toBe(before.stepId)
    expect(r.batches).toHaveLength(0)
    expect(r.gauge.n).toBe(-5) // ahead of the model
    expect(() => r.gauge.hydrate(copy(r.f.container.getSnapshot().gauge.state))).not.toThrow()
    expect(r.gauge.n).toBe(1)
    const after = probe(r)
    expect(after.snapshot).toEqual(before.snapshot)
    expect(after.batches).toBe(0)
    expect(after.batchId).toBe(before.batchId)
    expectNoSilentChange(before, after)
  })

  // 15
  it('15. the journal read again: the proposals of a session that used the normal path, built again from their records (A2-P7) and presented to a second instance, give the same snapshot, the gauge included (CO5)', async () => {
    const first = start()
    first.gauge.onInput = s => { void first.f.actions.setGauge(s) }
    const before = probe(first)
    await first.f.actions.hit()
    first.gauge.selfChange(5)
    await settle()
    await first.f.actions.hit()
    first.gauge.selfChange(8)
    await settle()
    await first.f.actions.never()
    first.gauge.selfChange(-2) // not accepted
    await settle()
    const lines = first.stepped()
    expect(lines).toHaveLength(4)
    const rebuilt = lines.map(line => copy(line.accepted.map((a: any) => ({ type: a.mutation.type, payload: a.mutation.payload }))))
    const second = start()
    for (const proposal of rebuilt) await second.f.actions.raw(...proposal)
    expect(second.f.stepId).toBe(first.f.stepId)
    expect(second.f.container.getSnapshot()).toEqual(first.f.container.getSnapshot())
    expect(second.f.container.getSnapshot().gauge).toEqual(stateOf(8))
    expect(second.gauge.n).toBe(8)
    expectNoSilentChange(before, probe(first))
  })

  // 16
  it('16. restore and reset: the object receives hydrate with the state of the landing, nothing is thrown and no step is taken for it; after the jump a call outside an acceptor is refused as before it (CO2)', async () => {
    const r = start()
    await r.f.actions.setGauge({ n: 5 })
    const early = { data: getSnapshot(r.f.model), controlStates: [...r.f.controlStates] }
    await r.f.actions.setGauge({ n: 9 })
    expect(r.gauge.n).toBe(9)
    const lines = r.journal.length
    const calls = r.gauge.hydrateCalls.length
    expect(() => r.f.restore(early)).not.toThrow()
    expect(r.gauge.n).toBe(5)
    expect(r.gauge.hydrateCalls.length).toBeGreaterThan(calls)
    expect(r.gauge.hydrateCalls[r.gauge.hydrateCalls.length - 1]).toEqual({ n: 5 })
    expect(r.journal).toHaveLength(lines) // no step is taken for the jump
    expect(r.f.container.getSnapshot().gauge).toEqual(stateOf(5))
    let before = probe(r)
    expectRefusal(thrownBy(() => r.gauge.set(77)))
    expect(r.gauge.n).toBe(5)
    expectUnchanged(before, probe(r))
    expectNoSilentChange(before, probe(r))

    const callsBeforeReset = r.gauge.hydrateCalls.length
    expect(() => r.f.reset(input())).not.toThrow()
    expect(r.gauge.n).toBe(1)
    expect(r.gauge.hydrateCalls.length).toBeGreaterThan(callsBeforeReset)
    expect(r.gauge.hydrateCalls[r.gauge.hydrateCalls.length - 1]).toEqual({ n: 1 })
    expect(r.journal).toHaveLength(lines)
    before = probe(r)
    expectRefusal(thrownBy(() => r.gauge.set(78)))
    expect(r.gauge.n).toBe(1)
    expectUnchanged(before, probe(r))
    expectNoSilentChange(before, probe(r))
  })

  // 17
  it('17. an object taken out of the model by an acceptor (a nullable field set to null; its node removed): its later signals throw nothing, call no hydrate and change nothing (CO8)', async () => {
    const r = start()
    const spare = r.f.model.spare as Gauge
    const inner = r.f.model.child.gauge as Gauge
    await r.f.actions.dropSpare()
    await r.f.actions.dropChild()
    expect(r.f.model.spare).toBeNull()
    expect(r.f.model.child).toBeNull()
    const before = probe(r)
    const calls = { spare: spare.hydrateCalls.length, inner: inner.hydrateCalls.length }
    expect(() => spare.set(50)).not.toThrow()
    expect(() => inner.set(51)).not.toThrow()
    expect(spare.hydrateCalls).toHaveLength(calls.spare)
    expect(inner.hydrateCalls).toHaveLength(calls.inner)
    const after = probe(r)
    expectUnchanged(before, after)
    expectNoSilentChange(before, after)
  })

  // 18
  it('18. hydrate throws at the refusal: the user\'s onError receives what it threw, once; the call still throws WRITE_OUTSIDE_STEP; the model is unchanged and the next action steps (CO6)', async () => {
    const r = start({ onError: true })
    await r.f.actions.hit()
    const before = probe(r)
    r.gauge.hydrateThrows = down
    const error = thrownBy(() => r.gauge.set(42))
    expectRefusal(error)
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]).toBe(down)
    const after = probe(r)
    expectUnchanged(before, after)
    expectNoSilentChange(before, after)
    r.gauge.hydrateThrows = undefined
    await r.f.actions.hit()
    expect(probe(r).stepId).toBe(before.stepId + 1)
    expect(r.errors).toHaveLength(1)
  })

  // 19
  it('19. create(input, { owned: false }) given through any: the container is owned all the same (the assertions of test 1) (CO1)', async () => {
    await expectRefusedAtRest(start({ create: { owned: false } }))
  })

  // 20
  it('20. no batch without a step: over a scripted run of 200 calls drawn with a fixed seed (actions that step, that are refused, that change nothing; gauge.set from application code, from a reaction, from an autorun and from a timer), after each call either stepId rose by one with one more \'stepped\' line and one more batch, or the snapshot, stepId, batchId and the batches are all unchanged; at the end the number of batches is the number of \'stepped\' lines (CO2: the order of Daniel, as an invariant)', async () => {
    const arm = { reaction: false, autorun: false }
    let seed = 20261223
    const next = (): number => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const r = start({ onError: true }, x => x.addStepReaction({
      runOnInit: false,
      do: ({ data }: any) => { if (arm.reaction) { arm.reaction = false; data.gauge.set(Math.floor(next() * 1000)) } },
    }))
    r.f.container.autorun(() => {
      void r.f.model.hits
      if (arm.autorun) { arm.autorun = false; r.gauge.set(Math.floor(next() * 1000)) }
    })
    const kinds = new Set<number>()
    for (let i = 0; i < 200; i++) {
      const kind = Math.floor(next() * 7)
      kinds.add(kind)
      const before = probe(r)
      const steppedBefore = r.stepped().length
      switch (kind) {
        case 0: await r.f.actions.hit(); break
        case 1: await r.f.actions.never(); break
        case 2: await r.f.actions.nothing(); break
        case 3: thrownBy(() => r.gauge.set(Math.floor(next() * 1000))); break
        case 4: arm.reaction = true; await r.f.actions.hit(); arm.reaction = false; break
        case 5: arm.autorun = true; await r.f.actions.hit(); arm.autorun = false; break
        default: await new Promise<void>(done => { setTimeout(() => { thrownBy(() => r.gauge.set(Math.floor(next() * 1000))); done() }, 0) })
      }
      await settle()
      const after = probe(r)
      const stepped = r.stepped().length
      const moved = after.stepId === before.stepId + 1 && stepped === steppedBefore + 1 && after.batches === before.batches + 1
      const still = JSON.stringify(after.snapshot) === JSON.stringify(before.snapshot) && after.stepId === before.stepId
        && after.batchId === before.batchId && after.batches === before.batches && stepped === steppedBefore
      expect({ call: i, kind, ok: moved || still, trace: verdict(before, after) }).toEqual({ call: i, kind, ok: true, trace: verdict(before, after) })
      expectNoSilentChange(before, after)
    }
    expect(kinds.size).toBe(7)
    expect(r.batches.length).toBe(r.stepped().length)
    expect(r.stepped().length).toBeGreaterThan(0)
    expect(r.f.stepId).toBe(r.stepped().length)
  })

  // 21
  it('21. a signal that gives back the known state is nothing: after one action, gauge.set(1) (the known state { n: 1 }) never throws and gauge.set(k) with another value always throws WRITE_OUTSIDE_STEP, in a repeated sequence of both; stepId, batchId, the journal, the batches received, the snapshot never move and gauge.n is 1 after each call (CO2; OW5)', async () => {
    const r = start()
    await r.f.actions.hit()
    const before = probe(r)
    const values = [0, 1, 2, 1, 7, 1, 1, 42, 1, 3, 1, 9999, 1, 1, 5]
    let notRefused = 0
    let refused = 0
    for (let round = 0; round < 20; round++) {
      for (const v of values) {
        const error = thrownBy(() => r.gauge.set(v))
        if (v === 1) {
          expect(error).toBeUndefined()
          notRefused++
        } else {
          expectRefusal(error)
          refused++
        }
        expect(r.gauge.n).toBe(1)
        expect(r.f.stepId).toBe(before.stepId)
        expect(r.f.container.batchId).toBe(before.batchId)
        expect(r.journal.length).toBe(before.journalLines)
        expect(r.batches.length).toBe(before.batches)
      }
    }
    expect(notRefused).toBe(20 * values.filter(v => v === 1).length)
    expect(refused).toBe(20 * values.filter(v => v !== 1).length)
    expectUnchanged(before, probe(r))
    expectNoSilentChange(before, probe(r))
  })
})
