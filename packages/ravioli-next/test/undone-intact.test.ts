/**
 * M2 and M4 of Jared's conception plan (RAVIOLI-2-PLAN-CONCEPTION.md, section 4 and 9; ticket C6 waits for M2): an awaited
 * reaction that fails (its `do` throws, or its thenable is rejected) leaves EVERYTHING as it was before the step.
 * Spec: spec/RAVIOLI-NEXT.md, "Awaited reactions and the undo of a held step (lot R4)" U4 to U12, S17 to S19, V6/V7 (the
 * representation), RS5/RS8/RS12 (a jump), N20b/N21b (what has no line). Existing tests of the undo (`undo-step.test.ts`) prove
 * each point once, on the adventurer; this file proves that all of them hold together, in the cases a client's container meets:
 *   1. the awaited reaction is the only reaction;
 *   2. another reaction ran before it in the same step;
 *   3. the step was a composed pass;
 *   4. a call waits behind (queued while the reaction awaits);
 *   5. two failures in a row;
 *   6. an undo after a `reset` or a `restore`.
 * and M4: the journal line comes before the promise settles; the cases with no line; no batch before the awaited reaction
 * ends; the number given back is reused.
 *
 * What "intact" means here is one picture, taken before the call and compared after the undo: the model (as plain data and as
 * the container's snapshot), the step number, the epoch, the control states, the representation, the batch number, the batches
 * the subscribers received.
 *
 * SPEC VS PLAN, case 4. The ask says "a call waiting behind runs after the undo, on the restored state". U10 says it is
 * discarded `PRECEDING_STEP_UNDONE` ("they were meant for a state that is gone"). These tests follow the spec; the plan's
 * reading is an `it.todo` below. A call made AFTER the undo runs, on the restored state (tested).
 */
import { persist, rejected, subscriber } from './awaited-rig'
import { compose } from './rig'
import {
  Board, boardBase, boardInput, build, collecting, crafterContainer, getSnapshot, nowOf, onModel, onRep, quiet, repOf, settle, show, thrown,
} from './r5-rig'
import type { Write } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const down = new Error('git commit failed')
const down2 = new Error('git commit failed again')

const steppedOutcome = ({ outcome }: any): boolean => outcome !== undefined && outcome.status === 'stepped'
const sorted = (names: ReadonlyArray<string>): string[] => [...names].sort()

interface Seen { previous: string[]; states: string[]; count: number }
interface World {
  f: any
  journal: any[]
  writes: Write[]
  errors: unknown[]
  /** the batches a subscriber of the model container receives */
  batches: any[]
  /** the ids of the batches */
  ids(): number[]
  /** `once` runs, in order: the count the model had */
  onces: number[]
  /** what the spy reaction saw at each step (only when `spy`) */
  seen: Seen[]
  /** the runs of the transformation of the representation (V7: a step that is undone never runs it) */
  transformations: { n: number }
}

interface Options {
  /** reactions declared before the awaited one */
  before?: any[]
  /** reactions declared after the awaited one */
  after?: any[]
  /** a `once` reaction before the awaited one, counted in `onces` */
  once?: boolean
  /** a reaction before the awaited one that records previous and current control states */
  spy?: boolean
  /** no `onError`: the error rejects the promise of the call */
  bare?: boolean
}

/**
 * The board of the R5 rig (title, note, count, todos; the control states POSITIVE and BIG) with JUST_POSITIVE (needs the past),
 * BOOM (a predicate that throws at count 99), a representation, and ONE awaited reaction `persist` that stands for the commit
 * of the client, run for every step. The test decides when and how each write ends.
 */
function world(opts: Options = {}): World {
  const writes: Write[] = []
  const seen: Seen[] = []
  const onces: number[] = []
  const transformations = { n: 0 }
  let factory = boardBase()
    .addControlState('JUST_POSITIVE', ({ data, previousControlStates }: any) => data.count > 0 && !previousControlStates.includes('POSITIVE'))
    .addControlState('BOOM', ({ data }: any) => { if (data.count === 99) throw new Error('BOOM'); return false })
    .setRepresentation((args: any) => { transformations.n++; return show(args) })
  if (opts.spy === true) {
    factory = factory.addStepReaction({
      runOnInit: false,
      do: ({ data, controlStates, previousControlStates }: any) => {
        seen.push({ previous: sorted(previousControlStates), states: sorted(controlStates), count: data.count })
      },
    })
  }
  if (opts.once === true) factory = factory.addStepReaction({ runOnInit: false, once: true, do: ({ data }: any) => { onces.push(data.count) } })
  for (const r of opts.before ?? []) factory = factory.addStepReaction(r)
  factory = factory.addStepReaction(persist(writes, { when: steppedOutcome }))
  for (const r of opts.after ?? []) factory = factory.addStepReaction(r)
  const { errors, options } = collecting()
  const run = build(factory, boardInput(), opts.bare === true ? {} : options)
  const sub = subscriber(run.f)
  return { f: run.f, journal: run.journal, writes, errors, batches: sub.batches, ids: sub.ids, onces, seen, transformations }
}

/** Everything the client can read, as plain data, with the numbers of the batches received. */
const picture = (w: World): any => ({
  model: getSnapshot(w.f.model),
  container: w.f.container.getSnapshot(),
  stepId: w.f.stepId,
  epoch: w.f.epoch,
  states: sorted(w.f.controlStates),
  representation: repOf(w.f),
  batchId: w.f.container.batchId,
  batchIds: w.ids(),
})

/** A step that the client's commit accepts. */
async function commit(w: World, call: () => Promise<void>): Promise<void> {
  const before = w.writes.length
  const p = call()
  await settle()
  expect(w.writes).toHaveLength(before + 1)
  w.writes[before].done()
  await p
}

/** A call whose commit is still running: its write, and its promise. */
async function started(w: World, call: () => Promise<void>): Promise<{ write: Write; promise: Promise<void> }> {
  const before = w.writes.length
  const promise = call()
  await settle()
  expect(w.writes).toHaveLength(before + 1)
  return { write: w.writes[before], promise }
}

/** A step whose commit fails: awaited to its end. */
async function broken(w: World, call: () => Promise<void>, error: unknown = down): Promise<void> {
  const { write, promise } = await started(w, call)
  write.fail(error)
  await promise
}

const set = (w: World, n: number) => (): Promise<void> => w.f.actions.setCount(n)

/** The line of the journal that names `seq`, all of them. */
const linesOf = (w: World, seq: number): any[] => w.journal.filter((o: any) => o.seq === seq)

describe('case 1: the awaited reaction is the only reaction', () => {
  it('the model, its snapshot, the step number, the epoch, the control states, the representation and the batches are as before the step', async () => {
    const w = world()
    await commit(w, set(w, 1)) // a history: JUST_POSITIVE and POSITIVE
    const before = picture(w)
    expect(before.states).toEqual(['JUST_POSITIVE', 'POSITIVE'])
    await broken(w, set(w, 2))
    expect(picture(w)).toEqual(before)
    expect(w.f.model.count).toBe(1)
    expect(w.ids()).toEqual([1]) // no batch of the undone step ever left
  })

  it('while the commit runs the model shows the step, the representation and the subscribers do not (U4, V6); the return is whole', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const before = picture(w)
    const { write, promise } = await started(w, set(w, 2))
    expect(w.f.model.count).toBe(2) // the step is a step for whoever reads the instance
    expect(w.f.stepId).toBe(2)
    expect(sorted(w.f.controlStates)).toEqual(['POSITIVE'])
    expect(repOf(w.f)).toEqual(before.representation) // the representation shows a step once its chain is over
    expect(w.ids()).toEqual([1]) // nothing left
    write.fail(down)
    await promise
    expect(picture(w)).toEqual(before)
  })

  it('the observers that saw the step are woken once on the return, on the whole old state; a reader of the representation never ran', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const seen: number[] = []
    const model = onModel(w.f, () => { seen.push(w.f.model.count) })
    const rep = onRep(w.f, () => { void w.f.representation.count })
    await broken(w, set(w, 2))
    expect(seen).toEqual([1, 2, 1])
    expect(model.runs()).toBe(3)
    expect(rep.runs()).toBe(1)
    model.stop()
    rep.stop()
  })

  it('the transformation of the representation is not called for the undone step, nor while it is held (V7)', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const runs = w.transformations.n
    expect(runs).toBe(2) // creation, the step that stood
    const { write, promise } = await started(w, set(w, 2))
    expect(w.transformations.n).toBe(runs)
    write.fail(down)
    await promise
    expect(w.transformations.n).toBe(runs)
    await commit(w, set(w, 3))
    expect(w.transformations.n).toBe(runs + 1)
  })

  it('the record of the undone step: `undone`, its seq, the step number of before, what it accepted, the error itself; it is lastProposal, and it is the only journal line of that seq', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const lines = w.journal.length
    await broken(w, set(w, 2))
    const seq = 2
    expect(w.journal.slice(lines)).toHaveLength(1)
    expect(linesOf(w, seq)).toHaveLength(1)
    const record = linesOf(w, seq)[0]
    expect(record.status).toBe('undone')
    expect(record.step).toBe(1)
    expect(record.accepted.map((a: any) => a.mutation)).toEqual([{ type: 'setCount', payload: 2 }])
    expect(record.rejected).toEqual([])
    expect(record.failed).toEqual([])
    expect(record.error).toBe(down)
    expect(record.message).toBe(down.message)
    expect(Object.isFrozen(record)).toBe(true)
    expect(w.f.lastProposal === record).toBe(true)
    expect(w.journal.filter((o: any) => o.status === 'stepped' && o.seq === seq)).toEqual([])
  })

  it('with onError, the promise resolves with undefined and the error is told once, the very value', async () => {
    const w = world()
    const { write, promise } = await started(w, set(w, 2))
    write.fail(down)
    await expect(promise).resolves.toBeUndefined()
    expect(w.errors).toEqual([down])
    expect(w.errors[0]).toBe(down)
  })

  it('without onError, the promise rejects with the very value, and the state is back all the same', async () => {
    const w = world({ bare: true })
    const before = picture(w)
    const { write, promise } = await started(w, set(w, 2))
    write.fail(down)
    expect(await rejected(promise)).toBe(down)
    expect(picture(w)).toEqual(before)
    expect(linesOf(w, 1)[0].status).toBe('undone')
  })

  it('a `do` that throws before it returns a promise undoes the step as well', async () => {
    const boom = new Error('no connection')
    const { errors, options } = collecting()
    const run = build(boardBase().setRepresentation(show).addStepReaction({ awaited: true, runOnInit: false, do: () => { throw boom } }), boardInput(), options)
    const before = { model: getSnapshot(run.f.model), step: run.f.stepId, rep: repOf(run.f) }
    await run.f.actions.setCount(5)
    expect({ model: getSnapshot(run.f.model), step: run.f.stepId, rep: repOf(run.f) }).toEqual(before)
    expect(errors).toEqual([boom])
    expect(run.journal.map((o: any) => o.status)).toEqual(['undone'])
  })

  it('the step number is given back: the next accepted step takes it, so does its batch; seq goes on; no gap is seen', async () => {
    const w = world()
    await commit(w, set(w, 1))
    await broken(w, set(w, 2))
    expect(w.f.stepId).toBe(1)
    await commit(w, set(w, 3))
    expect(w.f.stepId).toBe(2)
    expect(w.ids()).toEqual([1, 2])
    expect(w.batches[1].id).toBe(2)
    expect(w.journal.map((o: any) => [o.seq, o.status, o.step])).toEqual([[1, 'stepped', 1], [2, 'undone', 1], [3, 'stepped', 2]])
    expect(w.f.lastProposal.step).toBe(2)
  })

  it('the control states are those of before, not computed again: the past they depend on is kept; the next step sees them as its previous ones', async () => {
    const w = world({ spy: true })
    await commit(w, set(w, 1))
    await broken(w, set(w, 2)) // computed again from count 1 with previous [POSITIVE, JUST_POSITIVE] it would be [POSITIVE] only
    expect(sorted(w.f.controlStates)).toEqual(['JUST_POSITIVE', 'POSITIVE'])
    await commit(w, set(w, 3))
    const last = w.seen[w.seen.length - 1]
    expect(last.previous).toEqual(['JUST_POSITIVE', 'POSITIVE'])
    expect(last.states).toEqual(['POSITIVE'])
  })
})

describe('case 2: another reaction ran before the awaited one in the same step', () => {
  it('the state is back, and what the reaction did outside the model stays done', async () => {
    const done: number[] = []
    const w = world({ before: [{ runOnInit: false, do: ({ data }: any) => { done.push(data.count) } }] })
    await commit(w, set(w, 1))
    const before = picture(w)
    await broken(w, set(w, 2))
    expect(picture(w)).toEqual(before)
    expect(done).toEqual([1, 2]) // what it did outside the model stays done
  })

  it('what it proposed through `actions` is not presented: it was a consequence of a step that did not happen', async () => {
    const w = world({ before: [{ runOnInit: false, when: ({ data }: any) => data.count === 2, do: ({ actions }: any) => { void actions.setNote('consequence') } }] })
    await commit(w, set(w, 1))
    const before = picture(w)
    const lines = w.journal.length
    const { write, promise } = await started(w, set(w, 2))
    write.fail(down)
    await promise
    await settle()
    expect(picture(w)).toEqual(before)
    expect(w.f.model.note).toBe('')
    expect(w.writes).toHaveLength(2) // no step was proposed for it: no commit was asked
    const news = w.journal.slice(lines)
    expect(news.map((o: any) => o.status)).toEqual(['undone', 'discarded'])
    expect(news[1].action).toBe('setNote') // the call it made, discarded as the calls that waited
    expect(news[1].reason.code).toBe('PRECEDING_STEP_UNDONE')
  })

  it('a `once` reaction that fired in the undone step fires again, once, at a later step', async () => {
    const w = world({ once: true })
    await broken(w, set(w, 1))
    expect(w.onces).toEqual([1])
    await commit(w, set(w, 2))
    expect(w.onces).toEqual([1, 2])
    await commit(w, set(w, 3))
    expect(w.onces).toEqual([1, 2]) // once, again: no more
  })

  it('a `once` reaction that fired in a step that stood stays spent', async () => {
    const w = world({ once: true })
    await commit(w, set(w, 1))
    await broken(w, set(w, 2))
    await commit(w, set(w, 3))
    expect(w.onces).toEqual([1])
  })

  it('a reaction declared after the awaited one did not run for the undone step (U9)', async () => {
    const after: number[] = []
    const w = world({ after: [{ runOnInit: false, do: ({ data }: any) => { after.push(data.count) } }] })
    await commit(w, set(w, 1))
    await broken(w, set(w, 2))
    expect(after).toEqual([1])
  })
})

describe('case 3: the step was a composed pass', () => {
  const pass = (w: World) => (): Promise<void> => w.f.actions.raw(...compose(
    [{ type: 'setCount', payload: 7 }, { type: 'setTitle', payload: 'T' }],
    [{ type: 'addTodo', payload: 'd' }],
  ))

  it('every mutation of the pass is taken back, the list too, with the same items; the record keeps them all as accepted', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const todos = [...w.f.model.todos.toArray()]
    const before = picture(w)
    await broken(w, pass(w))
    expect(picture(w)).toEqual(before)
    expect(w.f.model.todos.length).toBe(3)
    expect(w.f.model.todos.toArray().every((t: any, i: number) => t === todos[i])).toBe(true)
    const record = w.f.lastProposal
    expect(record.status).toBe('undone')
    expect(record.accepted.map((a: any) => a.mutation.type)).toEqual(['setCount', 'setTitle', 'addTodo'])
    expect(record.step).toBe(1)
  })

  it('a pass with a refused item: the rejection stays in the record of the undone step, nothing else', async () => {
    const w = world()
    const before = picture(w)
    await broken(w, () => w.f.actions.raw(...compose([{ type: 'setCount', payload: 7 }], [{ type: 'never' }])))
    expect(picture(w)).toEqual(before)
    const record = w.f.lastProposal
    expect(record.status).toBe('undone')
    expect(record.accepted.map((a: any) => a.mutation.type)).toEqual(['setCount'])
    expect(record.rejected.map((r: any) => r.reason.code)).toEqual(['NEVER'])
  })

  it('the next pass takes the step number back, and the same batch number', async () => {
    const w = world()
    await commit(w, set(w, 1))
    await broken(w, pass(w))
    await commit(w, pass(w))
    expect(w.f.stepId).toBe(2)
    expect(w.ids()).toEqual([1, 2])
    expect(w.f.model.todos.length).toBe(4)
    expect(w.f.model.title).toBe('T')
  })
})

describe('case 4: a call waits behind while the reaction awaits', () => {
  it('the state is intact once the discarded calls are recorded: each is PRECEDING_STEP_UNDONE with the number the undone step took, in the order of the calls, after the undone record; their promises resolve', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const before = picture(w)
    const lines = w.journal.length
    const { write, promise } = await started(w, set(w, 2))
    const first = w.f.actions.setNote('first')
    const second = w.f.actions.setTitle('second')
    await settle()
    expect(w.f.model.note).toBe('') // they wait: the instance is busy
    write.fail(down)
    await promise
    await expect(first).resolves.toBeUndefined()
    await expect(second).resolves.toBeUndefined()
    expect(picture(w)).toEqual(before)
    const news = w.journal.slice(lines)
    expect(news.map((o: any) => [o.seq, o.status])).toEqual([[2, 'undone'], [3, 'discarded'], [4, 'discarded']])
    expect(news.slice(1).map((o: any) => o.action)).toEqual(['setNote', 'setTitle'])
    for (const o of news.slice(1)) {
      expect(o.reason.code).toBe('PRECEDING_STEP_UNDONE')
      expect(o.reason.meta).toEqual({ stepId: 2 })
      expect(o.step).toBe(1)
    }
    expect(w.f.lastProposal === news[2]).toBe(true)
    expect(w.writes).toHaveLength(2) // nothing of them was written, no commit asked
    expect(w.errors).toEqual([down])
  })

  it('a call made after the return runs, on the restored state, and takes the number that was given back', async () => {
    const w = world({ spy: true })
    await commit(w, set(w, 1))
    const { write, promise } = await started(w, set(w, 2))
    void w.f.actions.setNote('waiting')
    write.fail(down)
    await promise
    await commit(w, () => w.f.actions.setTitle('after')) // presented against count 1
    expect(w.f.model.count).toBe(1)
    expect(w.f.model.title).toBe('after')
    expect(w.f.model.note).toBe('')
    expect(w.f.stepId).toBe(2)
    expect(w.ids()).toEqual([1, 2])
    const last = w.seen[w.seen.length - 1]
    expect(last.count).toBe(1)
    expect(last.previous).toEqual(['JUST_POSITIVE', 'POSITIVE'])
  })

  it('an observer that sees the model come back and asks for something is presented after the discarded ones, against the state it saw', async () => {
    const w = world()
    await commit(w, set(w, 1))
    let asked = false
    const stop = w.f.container.autorun(() => {
      if (w.f.model.count === 1 && w.f.stepId === 1 && asked) void w.f.actions.setNote('from the observer')
    })
    const { write, promise } = await started(w, set(w, 2))
    void w.f.actions.setTitle('waiting')
    asked = true
    write.fail(down)
    await promise
    await settle()
    await settle()
    stop()
    // the observer's call is a step of its own: it waits for its commit
    expect(w.writes).toHaveLength(3)
    w.writes[2].done()
    await settle()
    expect(w.f.model.note).toBe('from the observer')
    expect(w.f.model.title).toBe('Board') // the waiting call was discarded
    expect(w.f.model.count).toBe(1)
    const statuses = w.journal.map((o: any) => o.status)
    expect(statuses).toEqual(['stepped', 'undone', 'discarded', 'stepped'])
  })

  it.todo('[plan, against U10] a call that waits behind the undone step is presented after the undo, on the restored state: the spec discards it (PRECEDING_STEP_UNDONE); to be settled between Jared and Ravioli')
})

describe('case 5: two failures in a row', () => {
  it('after each, the picture is the one of before; both are undone records with their own seq and the same step number; each error is told', async () => {
    const w = world({ once: true, spy: true })
    await commit(w, set(w, 1))
    const before = picture(w)
    await broken(w, set(w, 2), down)
    expect(picture(w)).toEqual(before)
    await broken(w, set(w, 9), down2)
    expect(picture(w)).toEqual(before)
    const undone = w.journal.filter((o: any) => o.status === 'undone')
    expect(undone.map((o: any) => [o.seq, o.step])).toEqual([[2, 1], [3, 1]])
    expect(undone.map((o: any) => o.error)).toEqual([down, down2])
    expect(w.errors).toEqual([down, down2])
    expect(w.f.lastProposal === undone[1]).toBe(true)
    expect(w.ids()).toEqual([1])
  })

  it('the `once` reaction is given back twice: it fires in each failed step and is still owed one run', async () => {
    const w = world({ once: true })
    await broken(w, set(w, 1))
    await broken(w, set(w, 2))
    expect(w.onces).toEqual([1, 2])
    await commit(w, set(w, 3))
    expect(w.onces).toEqual([1, 2, 3])
    await commit(w, set(w, 4))
    expect(w.onces).toEqual([1, 2, 3])
  })

  it('the next step takes the number after both: the step 1, the batch 1, seq 3 on the line', async () => {
    const w = world()
    await broken(w, set(w, 2), down)
    await broken(w, set(w, 3), down2)
    await commit(w, set(w, 4))
    expect(w.f.stepId).toBe(1)
    expect(w.ids()).toEqual([1])
    expect(w.journal.map((o: any) => [o.seq, o.status, o.step])).toEqual([[1, 'undone', 0], [2, 'undone', 0], [3, 'stepped', 1]])
  })

  it('two in a row without a pause: the second call waits behind the first, is discarded, and the state is as before', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const before = picture(w)
    const { write, promise } = await started(w, set(w, 2))
    const behind = set(w, 9)()
    write.fail(down)
    await promise
    await behind
    expect(picture(w)).toEqual(before)
    expect(w.writes).toHaveLength(2)
  })
})

describe('case 6: an undo after a reset or a restore', () => {
  it('after a reset: the undo gives back the state of the landing, the number of the landing (0), the epoch of the landing', async () => {
    const w = world()
    await commit(w, set(w, 1))
    w.f.reset({ ...boardInput(['x', 'y']), count: 4 })
    expect(w.f.stepId).toBe(0)
    const epoch = w.f.epoch
    expect(epoch).toBe(1)
    const before = picture(w)
    expect(before.model.count).toBe(4)
    expect(w.f.lastProposal).toBeUndefined() // RS8
    await broken(w, set(w, 5))
    expect(picture(w)).toEqual(before)
    expect(w.f.epoch).toBe(epoch)
    expect(w.f.lastProposal.status).toBe('undone')
    expect(w.f.lastProposal.step).toBe(0)
    expect(w.f.model.todos.length).toBe(2)
  })

  it('after a reset: the next step is step 1 of that epoch, and seq has gone on across the jump', async () => {
    const w = world()
    await commit(w, set(w, 1))
    w.f.reset(boardInput())
    await broken(w, set(w, 5))
    await commit(w, set(w, 6))
    expect(w.f.stepId).toBe(1)
    expect(w.f.epoch).toBe(1)
    expect(w.journal.map((o: any) => [o.seq, o.status, o.step])).toEqual([[1, 'stepped', 1], [2, 'undone', 0], [3, 'stepped', 1]])
  })

  it('after a restore to step 3: the undo gives back state, control states, number 3 and the epoch; the next step is 4', async () => {
    const w = world({ spy: true })
    await commit(w, set(w, 1))
    await commit(w, set(w, 2))
    const given = nowOf(w.f, { outcome: { step: 3 } })
    await commit(w, set(w, 8))
    w.f.restore(given)
    await settle()
    const before = picture(w)
    expect(before.stepId).toBe(3)
    expect(before.model.count).toBe(2)
    expect(before.epoch).toBe(1)
    await broken(w, set(w, 5))
    expect(picture(w)).toEqual(before)
    expect(w.f.lastProposal.status).toBe('undone')
    expect(w.f.lastProposal.step).toBe(3)
    await commit(w, set(w, 6))
    expect(w.f.stepId).toBe(4)
    expect(w.f.epoch).toBe(1)
    expect(w.f.lastProposal.step).toBe(4)
  })

  it('a call that waited behind a held step landed by a restore is not discarded by the jump; the undo of the step after it discards its own', async () => {
    const w = world()
    w.f.restore(nowOf(w.f, { outcome: { step: 3 } }))
    const before = picture(w)
    const { write, promise } = await started(w, set(w, 5))
    const behind = w.f.actions.setNote('behind')
    write.fail(down)
    await promise
    await behind
    expect(picture(w)).toEqual(before)
    expect(w.journal.map((o: any) => [o.status, o.step])).toEqual([['undone', 3], ['discarded', 3]])
  })
})

describe('M4: what Jared asks Ravioli to confirm', () => {
  it('[M4a] the journal line is there when the promise settles: a step that stands', async () => {
    const w = world()
    let atSettle = -1
    const p = set(w, 1)().then(() => { atSettle = w.journal.length })
    await settle()
    expect(w.journal).toHaveLength(0) // not before the commit has ended (U5)
    w.writes[0].done()
    await p
    expect(atSettle).toBe(1)
    expect(w.journal[0].status).toBe('stepped')
  })

  it('[M4a] the journal line is there when the promise settles: a step undone, with onError (resolves) and without (rejects)', async () => {
    const w = world()
    let atSettle = -1
    const p = set(w, 1)().then(() => { atSettle = w.journal.length })
    await settle()
    expect(w.journal).toHaveLength(0)
    w.writes[0].fail(down)
    await p
    expect(atSettle).toBe(1)
    expect(w.journal[0].status).toBe('undone')

    const bare = world({ bare: true })
    let atReject = -1
    const q = set(bare, 1)().catch(() => { atReject = bare.journal.length })
    await settle()
    bare.writes[0].fail(down)
    await q
    expect(atReject).toBe(1)
    expect(bare.journal[0].status).toBe('undone')
  })

  it('[M4a] a call that is discarded has its line when its promise resolves too', async () => {
    const w = world()
    const { write, promise } = await started(w, set(w, 1))
    let atSettle = -1
    const behind = w.f.actions.setNote('x').then(() => { atSettle = w.journal.length })
    write.fail(down)
    await promise
    await behind
    expect(atSettle).toBe(2)
  })

  it('[M4b] no line while the commit runs: the record of a held step is journaled once, when it ends (U5)', async () => {
    const w = world()
    const { write, promise } = await started(w, set(w, 1))
    expect(w.f.lastProposal.status).toBe('stepped') // shown from its commit
    expect(w.journal).toEqual([])
    write.done()
    await promise
    expect(w.journal).toHaveLength(1)
  })

  it('[M4b] no line at all: a commit check that fails undoes the proposal whole, the promise rejects (N21b, N20b), no seq is taken', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const before = picture(w)
    const lines = w.journal.length
    const e = await rejected(w.f.actions.setCount(99))
    expect(String(e?.message)).toMatch(/BOOM/)
    expect(picture(w)).toEqual(before)
    expect(w.journal).toHaveLength(lines)
    expect(w.f.lastProposal.seq).toBe(1)
    expect(w.writes).toHaveLength(1) // no commit asked
    await commit(w, set(w, 2))
    expect(w.journal[lines].seq).toBe(2) // no number was taken
  })

  it('[M4b] no line at all: an action called from the function of a computed throws TRANSACTION_IN_COMPUTED at the call (S1.1)', async () => {
    const w = world()
    const computed = w.f.container.computed(() => {
      let error: unknown
      try { void w.f.actions.setCount(1) } catch (e) { error = e }
      throw error
    })
    expect(thrown(() => computed.get())?.code).toBe('TRANSACTION_IN_COMPUTED')
    expect(w.journal).toEqual([])
    expect(w.f.stepId).toBe(0)
    expect(w.writes).toHaveLength(0)
  })

  it('[M4b] no line at all: a reset and a restore (RS8)', async () => {
    const w = world()
    await commit(w, set(w, 1))
    const lines = w.journal.length
    w.f.reset(boardInput())
    w.f.restore(nowOf(w.f, { outcome: { step: 5 } }))
    await settle()
    expect(w.journal).toHaveLength(lines)
    expect(w.f.lastProposal).toBeUndefined()
  })

  it('[M4b] a line, though no step: a refused proposal, an unchanged one and a call not allowed each have their record, with a seq', async () => {
    const w = world()
    await w.f.actions.never()
    await w.f.actions.blocked()
    expect(w.journal.map((o: any) => [o.seq, o.status])).toEqual([[1, 'rejected'], [2, 'discarded']])
    expect(w.writes).toHaveLength(0) // no step, no commit asked
  })

  it('[M4c] no batch before the awaited reaction ends: none while it runs, one when it succeeds, none when it fails', async () => {
    const w = world()
    const a = await started(w, set(w, 1))
    expect(w.batches).toHaveLength(0)
    a.write.done()
    await a.promise
    expect(w.batches).toHaveLength(1)
    const b = await started(w, set(w, 2))
    expect(w.batches).toHaveLength(1)
    b.write.fail(down)
    await b.promise
    expect(w.batches).toHaveLength(1)
    expect(w.f.container.batchId).toBe(1)
  })

  it('[M4c] container.batchId while an awaited reaction holds a step (U4): read during the hold, after a success, after an undo', async () => {
    const w = world()
    await commit(w, set(w, 1))
    expect(w.f.container.batchId).toBe(1)
    const received = w.batches.length
    const held = await started(w, set(w, 2))
    // OBSERVED: during the hold batchId is already the NEW number (2), though the commit is not done and no batch was sent.
    expect(w.f.container.batchId).toBe(2)
    expect(w.batches).toHaveLength(received) // no subscriber received a batch during the hold
    held.write.done()
    await held.promise
    expect(w.f.container.batchId).toBe(2) // after a success: still 2, and the batch 2 was sent
    expect(w.ids()).toEqual([1, 2])
    const lost = await started(w, set(w, 3))
    expect(w.f.container.batchId).toBe(3) // during the second hold: the new number again
    expect(w.batches).toHaveLength(2)
    lost.write.fail(down)
    await lost.promise
    expect(w.f.container.batchId).toBe(2) // after the undo: given back
    expect(w.batches).toHaveLength(2)
  })

  it('[M4c] a replica that applies every batch it receives is the model after an undo and after the step that takes the number back', async () => {
    const w = world()
    const replica = crafterContainer(Board, { hydration: w.f.container.getHydration() })
    w.f.container.subscribe((b: any) => { replica.applyBatch(b) })
    await commit(w, set(w, 1))
    await broken(w, set(w, 2))
    await commit(w, () => w.f.actions.setTitle('t'))
    expect(replica.getSnapshot()).toEqual(w.f.container.getSnapshot())
    expect(w.ids()).toEqual([1, 2])
  })

  it('[M4d] an undo gives its number back, and it is reused: step, batch; `seq` is not given back', async () => {
    const w = world()
    await commit(w, set(w, 1))
    await broken(w, set(w, 2))
    expect(w.f.stepId).toBe(1)
    expect(w.f.container.batchId).toBe(1)
    await commit(w, set(w, 3))
    expect(w.f.stepId).toBe(2)
    expect(w.f.container.batchId).toBe(2)
    expect(w.journal.map((o: any) => o.seq)).toEqual([1, 2, 3])
  })
})
