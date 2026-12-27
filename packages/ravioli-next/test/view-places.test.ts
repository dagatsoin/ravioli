/**
 * Where a view stands (spec/VIEWS.md, lot V1b: VW1, VW3, VW8, VW13, DV16). Written before any code.
 */
import {
  expectError, game, gameBase, gameInput, newRuns, quiet, repOf, rowId, rowsOf, Sentence, standard, textsOf, thrown, view,
} from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const titles = (c: unknown): any => view(c).map((x: any) => ({ title: x.title }))

describe('a view is a value of the result, at a key of its root (VW1)', () => {
  it('VW1 a chain at a key of the root is a view, beside plain values', () => {
    const { f } = game(({ data }: any) => ({
      title: data.title,
      upper: data.title.toUpperCase(),
      open: view(data.todos).map((t: any) => ({ text: t.text })),
      openCount: view(data.todos).count(),
      nothing: null,
    }))
    expect(repOf(f)).toEqual({
      title: 'Game', upper: 'GAME', open: [{ text: 'a' }, { text: 'b' }, { text: 'c' }], openCount: 3, nothing: null,
    })
  })

  it('DV16 the id of a row is its place and the id of its item', () => {
    const { f } = game()
    const item = f.model.todos.at(1)
    const row = f.representation.open.getById(rowId('open', f.idOf(item)))
    expect(row === f.representation.open.at(1)).toBe(true)
    expect(f.idOf(f.representation.open.at(1))).toBe(rowId('open', f.idOf(item)))
  })

  const below: Array<[string, (data: any) => unknown]> = [
    ['under an object', data => ({ box: { inner: view(data.todos).count() } })],
    ['two objects down', data => ({ box: { more: { inner: view(data.todos).count() } } })],
    ['in an array', data => ({ all: [view(data.todos).count()] })],
    ['in a row', data => ({ rows: data.todos.toArray().map((t: any) => ({ inner: view(data.units).count() })) })],
    ['in a Map', data => ({ byName: new Map([['k', view(data.todos).count()]]) })],
    // deeper than the depth the types walk (B8): refused at run time all the same
    ['nine objects down', data => ({ a: { b: { c: { d: { e: { f: { g: { h: { i: { inner: view(data.todos).count() } } } } } } } } } })],
  ]

  it.each(below)('VW1 VW15 a chain %s: create throws PROJECTION_BAD_PLACE', (_name, result) => {
    expectError(thrown(() => game(({ data }: any) => result(data))), 'PROJECTION_BAD_PLACE', Sentence.place)
  })

  it.each(below)('VW1 VW11 a chain %s in a later run: PROJECTION_BAD_PLACE, and nothing of the run is shown', async (_name, result) => {
    const { f, errors } = game(({ data }: any) => ({
      ...standard()({ data }),
      ...(data.title === 'bad' ? (result(data) as object) : {}),
    }))
    const before = repOf(f)
    await f.actions.all({ type: 'setTitle', payload: 'bad' }, { type: 'setText', payload: [0, 'A'] })
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_BAD_PLACE', Sentence.place)
    expect(repOf(f)).toEqual(before)
  })

  it('VW1 M7 a chain in a row is refused whenever the result holds one: a row of an empty array is not there to be refused', async () => {
    const { f, errors } = game(({ data }: any) => ({
      rows: data.todos.toArray().filter((t: any) => t.done).map(() => ({ inner: view(data.units).count() })),
    }))
    expect(repOf(f)).toEqual({ rows: [] })
    await f.actions.toggle(0)
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_BAD_PLACE', Sentence.place)
    expect(repOf(f)).toEqual({ rows: [] })
  })

  it('VW1 V4 a static representation that gives a chain: create throws PROJECTION_BAD_PLACE', () => {
    const factory = gameBase().setStaticRepresentation(({ data }: any) => ({ open: view(data.todos) }))
    expectError(thrown(() => factory.create(gameInput())), 'PROJECTION_BAD_PLACE', Sentence.place)
  })

  it('VW1 V4 a static representation that gives a chain at a key that holds a slash: the message names the place as a pointer', () => {
    const factory = gameBase().setStaticRepresentation(({ data }: any) => ({ 'a/b': view(data.todos) }))
    const error = thrown(() => factory.create(gameInput()))
    expectError(error, 'PROJECTION_BAD_PLACE', Sentence.place)
    expect(error.message).toContain('`/a~1b`')
  })

  it('VW3 isChain: a plain object with head and terminal returned beside a view is plain data', () => {
    const { f } = game(({ data }: any) => ({
      fake: { head: [], terminal: { kind: 'count' } },
      openCount: view(data.todos).count(),
    }))
    expect(repOf(f)).toEqual({ fake: { head: [], terminal: { kind: 'count' } }, openCount: 3 })
  })
})

describe('the source (VW8)', () => {
  it('VW8 a view of a Map of models of this instance shows its items', () => {
    const { f } = game(({ data }: any) => ({ cards: titles(data.byKey) }))
    expect(repOf(f)).toEqual({ cards: [{ title: 'first' }] })
  })

  it('VW8 a view of a collection under an object of the model shows its items', () => {
    const { f } = game(({ data }: any) => ({ cards: titles(data.shelf.cards) }))
    expect(rowsOf(f.representation.cards).map(r => r.title)).toEqual(['one', 'two'])
  })
})

describe('what an app that writes no view pays (VW13)', () => {
  it('VW13 a result with no chain lands by reconcile: no engine, no output, no listener on the model', async () => {
    let attached: string[] = []
    let rig: any
    try {
      jest.isolateModules(() => {
        jest.doMock('@warfog/projections/owner', () => {
          const actual = jest.requireActual('@warfog/projections/owner') as any
          return {
            ...actual,
            attachContainer: (...args: any[]) => { attached.push('container'); return actual.attachContainer(...args) },
            attachRepresentation: (...args: any[]) => { attached.push('representation'); return actual.attachRepresentation(...args) },
          }
        })
        rig = require('./view-rig')
      })
      const plain = rig.game(({ data }: any) => ({ title: data.title, texts: data.todos.toArray().map((t: any) => ({ text: t.text })) }))
      await plain.f.actions.setText(0, 'A')
      expect(textsOf(plain.f.representation.texts)).toEqual(['A', 'b', 'c'])
      expect(attached).toEqual([])
      // the control: with a view, both are attached
      rig.game(rig.standard(newRuns()))
      expect(attached.sort()).toEqual(['container', 'representation'])
    } finally {
      jest.dontMock('@warfog/projections/owner')
    }
  })
})
