/**
 * R5, the errors of a transformation and of the readers of the representation (V21 to V23, V2; T34 to T40). Red by
 * construction. Tags as in representation.test.ts. `[Q 3]`: a result may not hold a part of the model; `[Q 5]`: a transformation that
 * fails leaves the representation as it was and the step stands.
 */
import {
  boardBase, boardInput, build, collecting, counting, getSnapshot, onRep, quiet, rejected, repOf, settle, show, shown, thrown,
} from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const boom = new Error('boom in the transformation')

/** `show`, but it throws once the model reaches `count`. */
const throwsAt = (count: number) => ({ data, ...rest }: any) => {
  if (data.count === count) throw boom
  return show({ data, ...rest })
}

describe('a transformation that fails (V21)', () => {
  it('T34 [V21][Q 5] a transformation that throws after a step: the step stands (model, stepId, lastProposal stepped, its journal line, its batch), the representation is whole as before, the error goes to onError and the promise resolves; with no onError the promise rejects with the very value', async () => {
    const { errors, options } = collecting()
    const run = shown(options, boardInput(), throwsAt(13))
    const { f } = run
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    const reader = onRep(f, () => { void f.representation.count; void f.representation.todos.length })
    const before = repOf(f)
    await f.actions.setCount(13) // resolves
    expect(errors).toEqual([boom])
    expect(errors[0]).toBe(boom)
    expect(f.model.count).toBe(13)
    expect(f.stepId).toBe(1)
    expect(f.lastProposal.status).toBe('stepped')
    expect(run.run.journal.map((o: any) => o.status)).toEqual(['stepped'])
    expect(batches).toHaveLength(1)
    expect(repOf(f)).toEqual(before)
    expect(reader.runs()).toBe(1)
    // with no onError
    const bare = shown({}, boardInput(), throwsAt(13)).f
    const rejection = await rejected(bare.actions.setCount(13))
    expect(rejection).toBe(boom)
    expect(bare.model.count).toBe(13)
    expect(bare.stepId).toBe(1)
  })

  it('T35 [V21][Q 5] at the next step the transformation runs again and the representation shows the model as it is', async () => {
    let fail = true
    const { errors, options } = collecting()
    const { f, calls } = shown(options, boardInput(), (args: any) => {
      if (fail && args.data.count === 13) throw boom
      return show(args)
    })
    await f.actions.setCount(13)
    expect(f.representation.count).toBe(0)
    fail = false
    await f.actions.setTitle('next')
    expect(calls.n).toBe(3) // the creation, the failed run, and the run that follows: the failed one is not tried again alone
    expect(f.representation.count).toBe(13) // the model as it is, the step that failed to show included
    expect(f.representation.title).toBe('next')
    expect(errors).toEqual([boom])
  })

  it('T36 [V10][V21][Q 3] a result that holds a function, and a result that holds a list of the model, fail as a throw does, with a CrafterError, and nothing of them is shown', async () => {
    const { errors, options } = collecting()
    const { f } = shown(options, boardInput(), ({ data }: any) => {
      if (data.count === 1) return { ...show({ data }), fn: () => 1 }
      if (data.count === 2) return { title: 'x', todos: data.todos } // a part of the model itself
      if (data.count === 3) return { title: 'x', first: data.todos.at(0) } // a node of the model
      return show({ data })
    })
    const before = repOf(f)
    await f.actions.setCount(1)
    expect(errors).toHaveLength(1)
    expect(errors[0].code).toBe('INVALID_VALUE')
    expect(repOf(f)).toEqual(before)
    await f.actions.setCount(2)
    expect(errors).toHaveLength(2)
    expect(errors[1].code).toBe('INVALID_VALUE') // V21 amended: only a node is CROSS_CONTAINER_MOVE
    expect(repOf(f)).toEqual(before)
    await f.actions.setCount(3)
    expect(errors).toHaveLength(3)
    expect(errors[2].code).toBe('CROSS_CONTAINER_MOVE')
    expect(repOf(f)).toEqual(before)
    expect(f.model.count).toBe(3) // the steps stand
    expect(getSnapshot(f.model).todos).toHaveLength(3) // and the model was not written through the result
  })
})

describe('a transformation that fails at creation (V22)', () => {
  it('T37 [V22] a transformation that throws on the initial state makes create throw that error', () => {
    const factory = boardBase().setRepresentation(() => { throw boom })
    expect(thrown(() => factory.create(boardInput()))).toBe(boom)
  })

  it('T37 [V21][V22] a transformation that returns undefined on the initial state makes create throw INVALID_VALUE', () => {
    const factory = boardBase().setRepresentation(() => undefined)
    const error = thrown(() => factory.create(boardInput()))
    expect(error).toBeDefined()
    expect(error.code).toBe('INVALID_VALUE')
  })

  it('T38 [V22][S16] a transformation that fails at the end of the chain of the creation: create has returned, the error goes to onError, else to console.error', async () => {
    const proposing = {
      once: true,
      do: ({ actions }: any) => { void actions.setCount(1) }, // runs at creation, and the step it proposes stands
    }
    const factory = (): any => boardBase().setRepresentation(throwsAt(1)).addStepReaction(proposing)
    const { errors, options } = collecting()
    const told = build(factory(), boardInput(), options)
    expect(told.f.model.count).toBe(1)
    expect(told.f.representation.count).toBe(0) // the representation of the initial state
    expect(errors).toEqual([boom])
    // with no onError
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const bare = build(factory(), boardInput())
    await settle()
    expect(bare.f.model.count).toBe(1)
    expect(error.mock.calls.some(call => call.includes(boom))).toBe(true)
  })
})

describe('the readers of the representation, and what is called from there (V23, V2)', () => {
  it('T39 [V23] a reader of the representation that throws is told once, the other readers run, the representation is written', async () => {
    const seen = new Error('a reader that throws')
    const { errors, options } = collecting()
    const { f } = shown(options)
    onRep(f, () => { if (f.representation.count === 1) throw seen })
    const other = onRep(f, () => { void f.representation.count })
    await f.actions.setCount(1)
    expect(errors.filter(e => e === seen)).toHaveLength(1)
    expect(errors).toHaveLength(1)
    expect(f.representation.count).toBe(1)
    expect(other.runs()).toBe(2)
  })

  it('T40 [V23][V2] an action called by a reader of the representation, and one called from the function of a transformation, are presented after the chain, behind the calls that already wait; a direct write from the function throws WRITE_OUTSIDE_STEP and fails the transformation', async () => {
    let f: any
    const seen: Array<{ title: string; note: string }> = []
    let fromFunction = false
    const c = counting(({ data }: any) => {
      if (data.count === 1 && f !== undefined && !fromFunction) { fromFunction = true; void f.actions.setNote('from the function') }
      return show({ data })
    })
    const run = build(boardBase().setRepresentation(c.fn), boardInput())
    f = run.f
    // an observer of the model that calls while the step's observers wake: the call waits, ahead of the two others
    let fired = false
    f.container.autorun(() => {
      if (f.model.count === 1 && !fired) { fired = true; void f.actions.setNote('waiting') }
    })
    let called = false
    onRep(f, () => {
      if (f.representation.count === 1 && !called) {
        called = true
        void f.actions.setTitle('from the reader')
        seen.push({ title: f.model.title, note: f.model.note }) // never presented inside the update of the representation
      }
    })
    await f.actions.setCount(1)
    await settle()
    expect(seen).toEqual([{ title: 'Board', note: '' }])
    expect(run.steps()).toEqual([['setCount 1'], ['setNote waiting'], ['setNote from the function'], ['setTitle from the reader']])
    expect(f.representation.title).toBe('from the reader')
    // a direct write from the function
    const { errors, options } = collecting()
    const writing = shown(options, boardInput(), ({ data }: any) => {
      if (data.count === 2) data.note = 'written from the transformation'
      return show({ data })
    }).f
    await writing.actions.setCount(2)
    expect(errors).toHaveLength(1)
    expect(errors[0].code).toBe('WRITE_OUTSIDE_STEP')
    expect(writing.model.note).toBe('')
    expect(writing.model.count).toBe(2) // the step stands
    expect(writing.representation.count).toBe(0) // the transformation failed: nothing shown
  })
})
