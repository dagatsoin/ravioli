/**
 * The views of an instance are those of its creation (spec/VIEWS.md, lot V1b, minimum version: VW3, VW4, VW5, VW15).
 * Every case counts the runs of each function. Views that come and go (VW6, VW7) are lot V1d. Written before any code.
 */
import {
  batchesOf, clear, expectError, game, gameBase, gameInput, newRuns, onRep, quiet, repOf, rowsOf, Sentence, standard, textsOf, thrown, view, wireOf,
} from './view-rig'
import { rootChains } from '../src/view-engine'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

describe('the functions are trusted (VW4)', () => {
  it('VW4 the views are built by one pass at creation', () => {
    const runs = newRuns()
    game(standard(runs))
    expect(runs).toEqual({ where: ['a', 'b', 'c'], map: ['a', 'b', 'c'], count: ['a', 'b', 'c'] })
  })

  it('VW4 a function made again at each run: after the build, no function runs while no item changes', async () => {
    const runs = newRuns()
    const { f } = game(standard(runs))
    clear(runs)
    await f.actions.setTitle('one')
    await f.actions.setTitle('two')
    await f.actions.movePlayer(5, 5)
    expect(f.representation.title).toBe('two')
    expect(runs).toEqual({ where: [], map: [], count: [] })
  })

  it('VW4 the functions of a later run are never called: those of the run in which the view appeared are', async () => {
    let run = 0
    const calls: number[] = []
    const { f } = game(({ data }: any) => {
      const mine = ++run
      return { title: data.title, open: view(data.todos).map((t: any) => { calls.push(mine); return { text: t.text, run: mine } }) }
    })
    calls.length = 0
    await f.actions.setText(0, 'A')
    expect(run).toBe(2)
    expect(calls).toEqual([1])
    expect(f.representation.open.at(0).run).toBe(1)
  })

  it('VW4 D14 D17 a function that reads a captured variable keeps the value of the run in which the view appeared, and nothing is told', async () => {
    const { f, errors } = game(({ data }: any) => {
      const title = data.title
      return { title, open: view(data.todos).map((t: any) => ({ text: t.text, of: title })) }
    })
    await f.actions.setTitle('after')
    await f.actions.setText(0, 'A')
    expect(f.representation.open.at(0).of).toBe('Game')
    expect(f.representation.open.at(1).of).toBe('Game')
    expect(errors).toEqual([])
  })
})

describe('what reads the whole source of a view again (VW5)', () => {
  it('VW5 one item changes: its functions run once, no other', async () => {
    const runs = newRuns()
    const { f } = game(standard(runs))
    clear(runs)
    await f.actions.setText(1, 'B')
    expect(runs).toEqual({ where: ['B'], map: ['B'], count: ['B'] })
  })

  it('VW5 DV24 a restore and a reset read nothing again', async () => {
    const runs = newRuns()
    const { f } = game(standard(runs))
    const start = wireOf(f)
    await f.actions.setText(2, 'C')
    clear(runs)
    f.restore(start)
    expect(runs).toEqual({ where: ['c'], map: ['c'], count: ['c'] })
    await f.actions.setText(0, 'A')
    clear(runs)
    f.reset(start.data)
    expect(runs).toEqual({ where: ['a'], map: ['a'], count: ['a'] })
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
  })

  it('VW5 FB2 a source that is reordered runs no function', async () => {
    const runs = newRuns()
    // six todos: Crafter sends one `reorder` for them; for three it sends `move` patches
    const input = gameInput()
    input.todos = ['a', 'b', 'c', 'd', 'e', 'f'].map((text, i) => ({ text, done: false, due: i + 1 }))
    const { f, errors } = game(standard(runs), x => x, input)
    const batches = batchesOf(f.container)
    clear(runs)
    await f.actions.reverse()
    // the premise: the step is one reorder
    expect(batches.map(b => b.patches.map((p: any) => p.op))).toEqual([['reorder']])
    expect(runs).toEqual({ where: [], map: [], count: [] })
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    expect(errors).toEqual([])
  })

  it('VW5 a control state that changes without switching the transformation runs no function', async () => {
    const runs = newRuns()
    const { f, errors } = game(standard(runs))
    clear(runs)
    await f.actions.setMode('edit')
    expect([...f.controlStates]).toEqual(['EDITING'])
    expect(runs).toEqual({ where: [], map: [], count: [] })
    expect(errors).toEqual([])
  })

  it('VW5 M2 the object above the collection is replaced: the same view, built once, and a row whose item stays is the same object', async () => {
    const seen: string[] = []
    const { f, errors } = game(({ data }: any) => ({
      cards: view(data.shelf.cards).map((c: any) => { seen.push(c.title); return { title: c.title } }),
    }))
    const first = f.representation.cards.at(0)
    const shelf = f.model.shelf
    const kept = f.idOf(f.model.shelf.cards.at(0))
    seen.length = 0
    await f.actions.replaceShelf('s2', [{ $id: kept, title: 'one' }, { $id: 'c3', title: 'three' }])
    expect(errors).toEqual([])
    // the premises: the object above the collection was replaced, and the first item of the new one is the same item
    expect(f.model.shelf !== shelf).toBe(true)
    expect(f.idOf(f.model.shelf.cards.at(0))).toBe(kept)
    expect(rowsOf(f.representation.cards).map(r => r.title)).toEqual(['one', 'three'])
    expect(seen).toEqual(['one', 'three'])
    expect(f.representation.cards.at(0) === first).toBe(true)
  })

  it('VW5 an array assigned to the collection: only the items that differ are computed', async () => {
    const runs = newRuns()
    const { f, errors } = game(standard(runs))
    const before = rowsOf(f.representation.open)
    const todos = rowsOf(f.model.todos).map((t: any) => ({ $id: f.idOf(t), text: t.text, done: t.done, due: t.due }))
    todos[1].text = 'B'
    clear(runs)
    await f.actions.replaceTodos(todos)
    expect(errors).toEqual([])
    expect(runs).toEqual({ where: ['B'], map: ['B'], count: ['B'] })
    expect(textsOf(f.representation.open)).toEqual(['a', 'B', 'c'])
    expect(rowsOf(f.representation.open).every((r, i) => r === before[i])).toBe(true)
  })
})

describe('the views of a result are its own keys that hold a chain (VW1, VW13)', () => {
  const open = view([]).count()
  const usual = { title: 'Game', open }

  it('VW1 VW13 a result with a null prototype holds the same views as a plain object', async () => {
    const bare = Object.assign(Object.create(null), usual)
    expect(rootChains(bare)).toEqual(rootChains(usual))
    expect(rootChains(bare)!.map(([key]) => key)).toEqual(['open'])

    const make = standard()
    const { f, errors } = game(({ data }: any) => Object.assign(Object.create(null), make({ data })))
    await f.actions.setText(0, 'A')
    expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
    expect(f.representation.openCount).toBe(3)
    expect(errors).toEqual([])
  })

  it('VW1 VW13 an enumerable key added to Object.prototype is no view of a result: the views found are those found before', () => {
    const before = rootChains(usual)
    let during: ReturnType<typeof rootChains>
    let none: ReturnType<typeof rootChains>
    try {
      ;(Object.prototype as any).inheritedView = open
      during = rootChains(usual)
      none = rootChains({ title: 'Game' })
    } finally {
      delete (Object.prototype as any).inheritedView
    }
    expect(during).toEqual(before)
    expect(during!.map(([key]) => key)).toEqual(['open'])
    expect(none).toBeUndefined()
  })
})

/** `standard`, but when the title is 'bad' its result is what `other` makes of it. */
const deviating = (other: (data: any, result: any) => any) => ({ data }: any): any => {
  const result = standard()({ data })
  return data.title === 'bad' ? other(data, result) : result
}

const openOf = (data: any): any =>
  view(data.todos).where((t: any) => !t.done).map((t: any) => ({ text: t.text, due: t.due }))

const changes: Array<[string, (data: any, result: any) => any]> = [
  ['a view that was not there at creation', (data, r) => ({ ...r, extra: view(data.units).count() })],
  ['a view that is missing: the key is absent', (_data, { openCount, ...r }) => r],
  ['a view that is missing: the key holds null', (_data, r) => ({ ...r, open: null })],
  ['a view that is missing: the key holds a plain array', (_data, r) => ({ ...r, open: [] })],
  ['a view moved to another key', (_data, { open, ...r }) => ({ ...r, other: open })],
  ['another direction of orderBy', (data, r) => ({ ...r, open: openOf(data).orderBy('due', 'desc') })],
  ['another field of orderBy', (data, r) => ({ ...r, open: openOf(data).orderBy('text') })],
  ['a function where orderBy had a field name', (data, r) => ({ ...r, open: openOf(data).orderBy((row: any) => row.due) })],
  ['no orderBy any more', (data, r) => ({ ...r, open: openOf(data) })],
  ['one stage more', (data, r) => ({ ...r, open: openOf(data).where(() => true).orderBy('due') })],
  ['a with that was not there', (data, r) => ({
    ...r,
    openCount: view(data.todos).with({ n: 1 }).where((t: any) => !t.done).count(),
  })],
  ['a list where a count was', (data, r) => ({ ...r, openCount: view(data.todos).where((t: any) => !t.done) })],
  ['another collection', (data, r) => ({ ...r, openCount: view(data.units).where(() => true).count() })],
]

describe('the views are fixed at creation (VW15, R1)', () => {
  it.each(changes)('VW15 VW3 %s: PROJECTION_VIEWS_CHANGED, nothing of the run is shown, and the next run that gives the same set lands', async (_name, other) => {
    const { f, errors } = game(deviating(other))
    const before = repOf(f)
    const rows = rowsOf(f.representation.open)
    const batches = batchesOf(f.representationContainer)
    await f.actions.all({ type: 'setTitle', payload: 'bad' }, { type: 'setText', payload: [0, 'A'] })
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    await f.actions.setTitle('after')
    expect(f.representation.title).toBe('after')
    expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
    expect(f.representation.open.at(0) === rows[0]).toBe(true)
    expect(batches).toHaveLength(1)
    expect(errors).toHaveLength(1)
  })

  it('VW3 VW15 asc written or not is one direction: the same view', async () => {
    const runs = newRuns()
    const { f, errors } = game(({ data }: any) => {
      const base = view(data.todos).map((t: any) => { runs.map.push(t.text); return { text: t.text, due: t.due } })
      return { title: data.title, open: data.title === 'Game' ? base.orderBy('due') : base.orderBy('due', 'asc') }
    })
    clear(runs)
    await f.actions.setTitle('after')
    expect(errors).toEqual([])
    expect(f.representation.title).toBe('after')
    expect(runs.map).toEqual([])
  })

  it('VW15 a view in a transformation bound to a control state: PROJECTION_VIEWS_CHANGED, the same view included', async () => {
    const { f, errors } = game(standard(), x => x.setRepresentation('EDITING', standard()))
    const before = repOf(f)
    await f.actions.setMode('edit')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(repOf(f)).toEqual(before)
    await f.actions.all({ type: 'setMode', payload: 'play' }, { type: 'setTitle', payload: 'after' })
    expect(f.representation.title).toBe('after')
    expect(errors).toHaveLength(1)
  })

  it('VW15 a bound transformation with no view, on an instance with views: PROJECTION_VIEWS_CHANGED', async () => {
    const { f, errors } = game(standard(), x => x.setRepresentation('EDITING', ({ data }: any) => ({ title: data.title })))
    const before = repOf(f)
    await f.actions.setMode('edit')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(repOf(f)).toEqual(before)
  })

  it('VW15 no view at creation, then a bound transformation that gives one: PROJECTION_VIEWS_CHANGED', async () => {
    const { f, errors } = game(({ data }: any) => ({ title: data.title }), x => x.setRepresentation('EDITING', standard()))
    await f.actions.setMode('edit')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(repOf(f)).toEqual({ title: 'Game' })
  })

  it('VW15 V22 a view in the bound transformation that creation runs: create throws PROJECTION_VIEWS_CHANGED', () => {
    const error = thrown(() =>
      game(standard(), x => x.setRepresentation('EDITING', standard()), { ...gameInput(), mode: 'edit' }))
    expectError(error, 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
  })

  it('VW15 VW11 without onError the promise of the call rejects with the error, and the step stands', async () => {
    const f = gameBase()
      .setRepresentation(deviating((_data, r) => ({ ...r, open: null })))
      .create(gameInput(), { journal: () => {} })
    const reader = onRep(f, () => { void f.representation.title })
    const call = f.actions.setTitle('bad')
    await expect(call).rejects.toMatchObject({ code: 'PROJECTION_VIEWS_CHANGED' })
    expect(f.model.title).toBe('bad')
    expect(f.stepId).toBe(1)
    expect(reader.runs()).toBe(1)
  })
})
