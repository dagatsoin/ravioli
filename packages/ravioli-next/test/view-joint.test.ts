/**
 * The landing of a chain (spec/VIEWS.md, lot V1b: VW9, VW10, DV20 to DV24, DV26). Written before any code.
 * The twin of SK40 stands first, under its title, word for word (DV22): never skipped, never rewritten.
 */
import {
  accepted, batchesOf, clear, game, gameInput, newRuns, onRep, persist, quiet, rejected, repOf, rowsOf, standard, textsOf, view, wireOf,
} from './view-rig'
import type { Write } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const boom = new Error('boom in the transformation')

it('SK40 through Ravioli: a reader of a projected row and of a field written by the transformation function wakes once per step', async () => {
  const { f, errors } = game()
  const seen: Array<[string, string]> = []
  const reader = onRep(f, () => { seen.push([f.representation.title, f.representation.open.at(0).text]) })
  const batches = batchesOf(f.representationContainer)
  const id = f.representationContainer.batchId
  await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'setText', payload: [0, 'A'] })
  expect(reader.runs()).toBe(2)
  expect(seen[1]).toEqual(['after', 'A'])
  expect(f.representationContainer.batchId).toBe(id + 1)
  expect(batches).toHaveLength(1)
  expect(errors).toEqual([])
})

describe('the run, in order (VW9, DV20)', () => {
  it('VW9 DV20 the transformation and the functions of the views run before the landing: read from them, the representation shows the rows of before the chain', async () => {
    const inTransformation: string[][] = []
    const inFunction: string[] = []
    let f: any
    const built = game(({ data }: any) => {
      if (f !== undefined) inTransformation.push(textsOf(f.representation.open))
      return {
        title: data.title,
        open: view(data.todos).map((t: any) => {
          if (f !== undefined) inFunction.push(f.representation.title)
          return { text: t.text }
        }),
      }
    })
    f = built.f
    await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'setText', payload: [0, 'A'] })
    expect(inTransformation).toEqual([['a', 'b', 'c']])
    expect(inFunction).toEqual(['Game'])
    expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
    expect(f.representation.title).toBe('after')
  })

  it('VW9 DV20 V6 a step and the two steps its reactions propose: one landing, one batch, each function once per changed item', async () => {
    const runs = newRuns()
    const { f, errors } = game(standard(runs), x => x
      .addStepReaction({ do: (a: any) => { if (accepted('setText')(a) && a.data.todos.at(0).text === 'A') void a.actions.setDue(0, 10) } })
      .addStepReaction({ do: (a: any) => { if (accepted('setDue')(a)) void a.actions.setTitle('after') } }))
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    await f.actions.setText(0, 'A')
    expect(f.stepId).toBe(3)
    expect(batches).toHaveLength(1)
    expect(runs).toEqual({ where: ['A'], map: ['A'], count: ['A'] })
    expect(textsOf(f.representation.open)).toEqual(['b', 'c', 'A'])
    expect(f.representation.title).toBe('after')
    expect(errors).toEqual([])
  })

  it('VW9 DV20 V7 a proposal rejected, one with no net change and a discarded call: no function of a view runs, no batch', async () => {
    const runs = newRuns()
    const { f } = game(standard(runs))
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    await f.actions.never()
    await f.actions.setText(0, 'a')
    await f.actions.blocked()
    expect(runs).toEqual({ where: [], map: [], count: [] })
    expect(batches).toHaveLength(0)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
  })
})

describe('one write (VW10, DV21)', () => {
  it('VW10 DV21 SK34 a chain that changes only the field of the transformation leaves the rows the same objects and wakes no reader of them', async () => {
    const runs = newRuns()
    const { f } = game(standard(runs))
    const before = rowsOf(f.representation.open)
    const list = f.representation.open
    const rows = onRep(f, () => { void textsOf(f.representation.open); void f.representation.openCount })
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    await f.actions.setTitle('after')
    expect(f.representation.title).toBe('after')
    expect(rows.runs()).toBe(1)
    expect(batches).toHaveLength(1)
    expect(f.representation.open === list).toBe(true)
    expect(rowsOf(f.representation.open).every((r, i) => r === before[i])).toBe(true)
    expect(runs).toEqual({ where: [], map: [], count: [] })
  })

  it('VW10 DV21 a chain that changes only rows wakes no reader of the field of the transformation', async () => {
    const { f } = game()
    const title = onRep(f, () => { void f.representation.title })
    await f.actions.setText(1, 'B')
    expect(textsOf(f.representation.open)).toEqual(['a', 'B', 'c'])
    expect(title.runs()).toBe(1)
  })
})

describe('at creation (VW9, DV23)', () => {
  it('VW9 DV23 V8 at creation the rows are there for the reactions of creation and when create returns', () => {
    const seen: unknown[] = []
    const { f } = game(standard(), x => x.addStepReaction({
      do: ({ representation }: any) => { seen.push([textsOf(representation.open), representation.openCount]) },
    }))
    expect(seen).toEqual([[['a', 'b', 'c'], 3]])
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(f.representation.openCount).toBe(3)
  })
})

describe('a held step and the jumps (DV24)', () => {
  it('DV24 V7 while a step is held the representation shows the rows of before; released, one landing', async () => {
    const writes: Write[] = []
    const runs = newRuns()
    const { f } = game(standard(runs), x => x.addStepReaction(persist(writes)))
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    const call = f.actions.setText(0, 'A')
    expect(writes).toHaveLength(1)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(runs.map).toEqual([])
    writes[0].done()
    await call
    expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
    expect(runs.map).toEqual(['A'])
    expect(batches).toHaveLength(1)
  })

  it('DV24 a held step that is undone: no function ran, no reader woke, no batch', async () => {
    const writes: Write[] = []
    const runs = newRuns()
    const { f } = game(standard(runs), x => x.addStepReaction(persist(writes)))
    const reader = onRep(f, () => { void textsOf(f.representation.open) })
    const batches = batchesOf(f.representationContainer)
    clear(runs)
    const call = f.actions.setText(0, 'A')
    writes[0].fail(new Error('the database is down'))
    await rejected(call)
    expect(runs).toEqual({ where: [], map: [], count: [] })
    expect(reader.runs()).toBe(1)
    expect(batches).toHaveLength(0)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
  })

  it('DV24 RS11 after a restore: one landing, and a row whose item is in both states is the same object', async () => {
    const { f, errors } = game()
    const start = wireOf(f)
    await f.actions.setText(0, 'A')
    const before = rowsOf(f.representation.open)
    const batches = batchesOf(f.representationContainer)
    f.restore(start)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(rowsOf(f.representation.open).every((r, i) => r === before[i])).toBe(true)
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
  })

  it('DV24 RS16 after a reset: one landing, and a row whose item is in both states is the same object', async () => {
    const { f, errors } = game(standard(), x => x, gameInput())
    const start = wireOf(f)
    await f.actions.toggle(1)
    const kept = rowsOf(f.representation.open)
    const batches = batchesOf(f.representationContainer)
    f.reset(start.data)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(f.representation.open.at(0) === kept[0]).toBe(true)
    expect(f.representation.open.at(2) === kept[1]).toBe(true)
    expect(f.representation.openCount).toBe(3)
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
  })
})

describe('what does not land (DV26)', () => {
  const failing: Array<[string, (data: any, result: any) => any]> = [
    ['the transformation throws', () => { throw boom }],
    ['its result is invalid', (_data, result) => ({ ...result, fn: () => 1 })],
  ]

  it.each(failing)('DV26 S13 %s: nothing of the chain is shown, the rows included; the next chain shows both in one batch', async (_name, fail) => {
    const { f, errors } = game(({ data }: any) => {
      const result = standard()({ data })
      return data.title === 'bad' ? fail(data, result) : result
    })
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    await f.actions.all({ type: 'setTitle', payload: 'bad' }, { type: 'setText', payload: [0, 'A'] })
    expect(errors).toHaveLength(1)
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    await f.actions.setTitle('after')
    expect(f.representation.title).toBe('after')
    expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
    expect(batches).toHaveLength(1)
    expect(errors).toHaveLength(1)
  })
})

it.todo('VW10 a view that appears, a view that disappears and a field, in one chain: one batch, one wake (V1d)')

it.todo('VW15 the example shown to Daniel: the first case of view-join.test.ts, lot V2 (JN13, JN16)')
