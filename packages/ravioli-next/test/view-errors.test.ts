/**
 * The refusals and the faults (spec/VIEWS.md, lot V1b: VW8, VW9, VW11, VW15, DV26, DV27, DV31). Written before any code.
 * A fault of the flush ends with the sentence of its code (VW15); of the rest of its message, only the key of the view
 * is asserted, for the four faults of a view.
 */
import {
  batchesOf, expectError, FaultSentence, game, gameBase, gameInput, quiet, repOf, rowsOf, Sentence, standard, textsOf, thrown,
  view,
} from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const boom = new Error('boom in a function of a view')

/** A title, and `open` as the chain `make` gives for the todos. */
const shows = (make: (data: any) => unknown) => ({ data }: any): any => ({ title: data.title, open: make(data) })
const texts = (data: any): any => view(data.todos).map((t: any) => ({ text: t.text }))

describe('a chain that is malformed: thrown by the method (VW11, VW15)', () => {
  const malformed: Array<[string, (data: any) => unknown, string]> = [
    ['where given what is not a function', d => view(d.todos).where(true), Sentence.where],
    ['map given what is not a function', d => view(d.todos).map('text'), Sentence.map],
    ['orderBy given neither a function nor a text', d => view(d.todos).orderBy(1), Sentence.orderByKey],
    ['a direction that is neither asc nor desc', d => view(d.todos).orderBy('due', 'up'), Sentence.direction],
    ['sum', d => view(d.todos).sum((t: any) => t.due), Sentence.sum],
    ['groupBy', d => view(d.todos).groupBy((t: any) => t.done), Sentence.groupBy],
  ]

  it.each(malformed)('VW11 VW15 %s: create throws PROJECTION_BAD_CHAIN with its sentence', (_name, make, sentence) => {
    expectError(thrown(() => game(shows(make))), 'PROJECTION_BAD_CHAIN', sentence)
  })

  it.each(malformed)('VW11 V21 %s in a later run: nothing of the run is shown, the error is told once', async (_name, make, sentence) => {
    const { f, errors } = game(shows(d => (d.title === 'bad' ? make(d) : texts(d))))
    const before = repOf(f)
    await f.actions.all({ type: 'setTitle', payload: 'bad' }, { type: 'setText', payload: [0, 'A'] })
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_BAD_CHAIN', sentence)
    expect(repOf(f)).toEqual(before)
  })
})

describe('a value of with that is not plain data (VW2, VW11, VW15)', () => {
  const contexts: Array<[string, (data: any) => unknown]> = [
    ['a number', () => 7],
    ['an object of the model', d => d.player],
    ['an object that holds a collection of the model', d => ({ todos: d.todos })],
    ['a function inside', () => ({ fn: () => 1 })],
    ['a Date inside', () => ({ at: new Date(0) })],
  ]

  it.each(contexts)('VW2 VW11 with given %s: create throws PROJECTION_BAD_CONTEXT with its sentence', (_name, value) => {
    expectError(thrown(() => game(shows(d => view(d.todos).with(value(d))))), 'PROJECTION_BAD_CONTEXT', Sentence.context)
  })

  it('VW2 VW11 a value of with that becomes bad in a later run: nothing of the run is shown', async () => {
    const { f, errors } = game(shows(d => view(d.todos).with({ at: d.title === 'bad' ? new Date(0) : 0 }).map((t: any) => ({ text: t.text }))))
    const before = repOf(f)
    await f.actions.setTitle('bad')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_BAD_CONTEXT', Sentence.context)
    expect(repOf(f)).toEqual(before)
  })
})

describe('a chain that is not at a key of the root (VW1)', () => {
  it('VW1 a chain in a row of a plain array: PROJECTION_BAD_PLACE with its place', () => {
    const error = thrown(() => game(({ data }: any) => ({ rows: [{ inner: view(data.todos) }] })))
    expectError(error, 'PROJECTION_BAD_PLACE', Sentence.place)
    expect(error.message).toContain('rows')
    expect(error.message).toContain('inner')
  })

  it('VW1 VW11 a static representation that gives a chain: PROJECTION_BAD_PLACE', () => {
    const factory = gameBase().setStaticRepresentation(({ data }: any) => ({ open: view(data.todos) }))
    expectError(thrown(() => factory.create(gameInput())), 'PROJECTION_BAD_PLACE', Sentence.place)
  })
})

describe('the source (VW8)', () => {
  const other = (): any => gameBase().create(gameInput()).model
  const sources: Array<[string, (data: any) => unknown]> = [
    ['a plain array', d => d.todos.toArray()],
    ['a collection of another instance', () => other().todos],
    ['a Set', d => d.tags],
    ['a list of leaves', d => d.names],
    ['a Map whose items carry no id', d => d.scores],
    ['a native Map', () => new Map([['k', { title: 'one' }]])],
    ['no collection at all', () => undefined],
  ]

  it.each(sources)('VW8 VW15 %s as a source: create throws PROJECTION_BAD_SOURCE with its sentence', (_name, source) => {
    expectError(thrown(() => game(shows(d => view(source(d)).count()))), 'PROJECTION_BAD_SOURCE', Sentence.source)
  })

  it('VW8 a collection of the representation as a source, in a later run: PROJECTION_BAD_SOURCE, nothing is shown', async () => {
    let f: any
    const built = game(({ data }: any) => ({
      title: data.title,
      plain: [{ text: 'p' }],
      open: view(data.title === 'bad' ? f.representation.plain : data.todos).count(),
    }))
    f = built.f
    const before = repOf(f)
    await f.actions.setTitle('bad')
    expect(built.errors).toHaveLength(1)
    expectError(built.errors[0], 'PROJECTION_BAD_SOURCE', Sentence.source)
    expect(repOf(f)).toEqual(before)
  })

  it('VW8 a collection that is dead: PROJECTION_BAD_SOURCE, nothing is shown', async () => {
    let dead: any
    const built = game(({ data }: any) => {
      if (dead === undefined) dead = data.shelf.cards
      return { title: data.title, cards: view(data.title === 'bad' ? dead : data.shelf.cards).count() }
    })
    const shelf = built.f.model.shelf
    await built.f.actions.replaceShelf('s2', [{ $id: 'c9', title: 'nine' }])
    // the premise: the shelf was replaced, and the list kept from creation is no longer the one of the model
    expect(built.f.model.shelf !== shelf).toBe(true)
    expect(dead !== built.f.model.shelf.cards).toBe(true)
    expect(built.errors).toEqual([])
    const before = repOf(built.f)
    await built.f.actions.setTitle('bad')
    expect(built.errors).toHaveLength(1)
    expectError(built.errors[0], 'PROJECTION_BAD_SOURCE', Sentence.source)
    expect(repOf(built.f)).toEqual(before)
  })
})

describe('a chain that is refused (VW9, step 2)', () => {
  it('VW9 a refused chain: the other views are as they were, nothing was disposed', async () => {
    const seen: string[] = []
    const { f, errors } = game(({ data }: any) => ({
      first: view(data.todos).map((t: any) => { seen.push(t.text); return { text: t.text } }),
      second: view(data.title === 'bad' ? data.todos.toArray() : data.units).count(),
    }))
    const rows = rowsOf(f.representation.first)
    await f.actions.setTitle('bad')
    expect(errors).toHaveLength(1)
    seen.length = 0
    await f.actions.all({ type: 'setTitle', payload: 'good' }, { type: 'setText', payload: [0, 'A'] })
    expect(seen).toEqual(['A'])
    expect(textsOf(f.representation.first)).toEqual(['A', 'b', 'c'])
    expect(f.representation.first.at(1) === rows[1]).toBe(true)
    expect(f.representation.second).toBe(3)
  })

  it('VW11 VW15 a set of views that changed: PROJECTION_VIEWS_CHANGED with its sentence', async () => {
    const { f, errors } = game(shows(d => (d.title === 'bad' ? null : texts(d))))
    await f.actions.setTitle('bad')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
  })
})

/** Each fault of the flush, with a chain that faults once a todo's text is 'boom'. */
const faults: Array<[string, string, (data: any) => unknown]> = [
  ['a map that throws', 'PROJECTION_FUNCTION_THREW', d => view(d.todos).map((t: any) => { if (t.text === 'boom') throw boom; return { text: t.text } })],
  ['a where that throws', 'PROJECTION_FUNCTION_THREW', d => view(d.todos).where((t: any) => { if (t.text === 'boom') throw boom; return true }).map((t: any) => ({ text: t.text }))],
  ['a sort key function that throws', 'PROJECTION_FUNCTION_THREW', d => texts(d).orderBy((r: any) => { if (r.text === 'boom') throw boom; return r.text })],
  ['a map that gives undefined', 'PROJECTION_BAD_ROW', d => view(d.todos).map((t: any) => (t.text === 'boom' ? undefined : { text: t.text }))],
  ['a map that gives null', 'PROJECTION_BAD_ROW', d => view(d.todos).map((t: any) => (t.text === 'boom' ? null : { text: t.text }))],
  ['a sort key that is NaN', 'PROJECTION_BAD_SORT_KEY', d => texts(d).orderBy((r: any) => (r.text === 'boom' ? NaN : 1))],
  ['a sort key that is an object', 'PROJECTION_BAD_SORT_KEY', d => texts(d).orderBy((r: any) => (r.text === 'boom' ? {} : r.text))],
  ['a row that holds a function', 'PROJECTION_ROW_NOT_WRITABLE', d => view(d.todos).map((t: any) => ({ text: t.text, extra: t.text === 'boom' ? () => 1 : null }))],
  ['a row that holds NaN', 'PROJECTION_ROW_NOT_WRITABLE', d => view(d.todos).map((t: any) => ({ text: t.text, n: t.text === 'boom' ? NaN : 1 }))],
]

describe('a view that faults is a failure of the transformation (VW11, AM11)', () => {
  it.each(faults)('VW11 %s, %s: nothing of the step is shown, the field beside it included; told once; mended, the step before and the new one land in one batch', async (_name, code, make) => {
    const { f, errors } = game(shows(make))
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'setText', payload: [0, 'boom'] })
    expect(errors).toHaveLength(1)
    expectError(errors[0], code, FaultSentence[code])
    expect(errors[0].message).toContain('open') // VW11: the place of the view
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    expect(f.model.title).toBe('after')
    expect(f.stepId).toBe(1)
    await f.actions.setText(0, 'mended')
    expect(errors).toHaveLength(1)
    expect(f.representation.title).toBe('after')
    expect(textsOf(f.representation.open)).toContain('mended')
    expect(batches).toHaveLength(1)
  })

  it('VW11 DV27 the error of a function that throws keeps the value it threw as its cause', async () => {
    const { f, errors } = game(shows(faults[0][2]))
    await f.actions.setText(0, 'boom')
    expect(errors).toHaveLength(1)
    expect((errors[0] as any).cause).toBe(boom)
  })

  it('VW11 a function that still throws: nothing new is shown, told once per chain', async () => {
    const { f, errors } = game(shows(faults[0][2]))
    const before = repOf(f)
    await f.actions.setText(0, 'boom')
    await f.actions.setTitle('one')
    await f.actions.setTitle('two')
    expect(errors.map((e: any) => e.code)).toEqual(['PROJECTION_FUNCTION_THREW', 'PROJECTION_FUNCTION_THREW', 'PROJECTION_FUNCTION_THREW'])
    expect(repOf(f)).toEqual(before)
  })

  it('VW11 V22 a view that faults at creation: create throws', () => {
    const input = gameInput()
    input.todos[0].text = 'boom'
    const error = thrown(() => game(shows(faults[0][2]), x => x, input))
    expectError(error, 'PROJECTION_FUNCTION_THREW', FaultSentence.PROJECTION_FUNCTION_THREW)
    expect(error.message).toContain('open')
  })

  it('VW11 DV26 with a second view that changed in the same chain: its rows land with the next chain that lands, once', async () => {
    const seen: string[] = []
    const { f } = game(({ data }: any) => ({
      open: faults[0][2](data),
      units: view(data.units).map((u: any) => { seen.push(u.name); return { name: u.name, x: u.x } }),
    }))
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    seen.length = 0
    await f.actions.all({ type: 'setText', payload: [0, 'boom'] }, { type: 'moveUnit', payload: [1, 7, 0] })
    expect(repOf(f)).toEqual(before)
    await f.actions.setText(0, 'mended')
    expect(f.representation.units.at(1).x).toBe(7)
    expect(textsOf(f.representation.open)).toEqual(['mended', 'b', 'c'])
    expect(seen).toEqual(['u1'])
    expect(batches).toHaveLength(1)
  })

  it('VW11 V21 without onError the promise of the call rejects with the error', async () => {
    const f = gameBase().setRepresentation(shows(faults[0][2])).create(gameInput(), { journal: () => {} })
    await expect(f.actions.setText(0, 'boom')).rejects.toMatchObject({ code: 'PROJECTION_FUNCTION_THREW' })
    expect(f.model.todos.at(0).text).toBe('boom')
  })
})

it.todo('an invalid result in a run where a view leaves and another appears: the representation is as it was; at the next run that lands, one batch, and a row of a view present before and after is the same object (V1d)')

describe('never the developer\'s (DV26, DV31)', () => {
  it('DV26 DV31 a patch that does not apply: PROJECTION_INTERNAL is told, the part of the transformation is shown, the rows are right when the chain is over', async () => {
    let refuseNext = false
    let rig: any
    try {
      jest.isolateModules(() => {
        jest.doMock('@warfog/crafter', () => {
          const actual = jest.requireActual('@warfog/crafter') as any
          return {
            ...actual,
            createFreeContainer: (options: any) => {
              const owner = actual.createFreeContainer(options)
              return {
                container: owner.container,
                reconcile: (entry: any) => owner.reconcile(entry),
                applyBatch: (batch: any) => owner.applyBatch(batch),
                writeStep: (patches: any, entry: any) => {
                  // an empty step (the probe DV25 allows) does not use the refusal up
                  if (refuseNext && patches.length > 0) {
                    refuseNext = false
                    throw new actual.CrafterError('BAD_PATCH', 'a patch of the test does not apply')
                  }
                  owner.writeStep(patches, entry)
                },
              }
            },
          }
        })
        rig = require('./view-rig')
      })
      const { f, errors } = rig.game()
      refuseNext = true
      await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'setText', payload: [0, 'A'] })
      expect(errors).toHaveLength(1)
      // the registry is isolated: its `CrafterError` is another class, so no `instanceof` here
      expect(errors[0].code).toBe('PROJECTION_INTERNAL')
      expect(String(errors[0].message).slice(-FaultSentence.PROJECTION_INTERNAL.length)).toBe(FaultSentence.PROJECTION_INTERNAL)
      expect(f.representation.title).toBe('after')
      expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
      expect(f.representation.openCount).toBe(3)
    } finally {
      jest.dontMock('@warfog/crafter')
    }
  })

  /**
   * The rig loaded with `@warfog/projections/owner` mocked: while `flag.up`, the next flush answers the real report with
   * one internal fault added at the head, of the first projection defined. The caller does `jest.dontMock`.
   * The registry is isolated: the transformations must use `rig.view`, and the errors are not `instanceof` our class.
   */
  function faultingFeed(): { rig: any; flag: { up: boolean } } {
    const flag = { up: false }
    let rig: any
    jest.isolateModules(() => {
      jest.doMock('@warfog/projections/owner', () => {
        const actual = jest.requireActual('@warfog/projections/owner') as any
        return {
          ...actual,
          attachContainer: (...args: any[]) => {
            const feed = actual.attachContainer(...args)
            const defined: any[] = []
            return {
              ...feed,
              define: (...given: any[]) => { const p = feed.define(...given); defined.push(p); return p },
              flush: (date: unknown) => {
                const report = feed.flush(date)
                if (!flag.up) return report
                flag.up = false
                const fault = {
                  projection: defined[0], internal: true, swap: false, kind: 'route', stage: null, key: null,
                  error: new Error('an internal error of the test'),
                }
                return { ...report, faults: [fault, ...report.faults] }
              },
            }
          },
        }
      })
      rig = require('./view-rig')
    })
    return { rig, flag }
  }

  const endsWithInternal = (e: any): void => {
    expect(e.code).toBe('PROJECTION_INTERNAL')
    expect(String(e.message).slice(-FaultSentence.PROJECTION_INTERNAL.length)).toBe(FaultSentence.PROJECTION_INTERNAL)
  }

  it('DV31 an internal error of the engine in a flush where no view faults: PROJECTION_INTERNAL is told once, and the chain lands', async () => {
    try {
      const { rig, flag } = faultingFeed()
      const { f, errors } = rig.game()
      const batches = rig.batchesOf(f.representationContainer)
      flag.up = true
      await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'setText', payload: [0, 'A'] })
      expect(flag.up).toBe(false)
      expect(errors).toHaveLength(1)
      endsWithInternal(errors[0])
      expect(f.representation.title).toBe('after')
      expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
      expect(batches).toHaveLength(1)
    } finally {
      jest.dontMock('@warfog/projections/owner')
    }
  })

  it('DV31 a landing that the output refuses for another reason than a patch: PROJECTION_INTERNAL is told once, nothing of the chain is shown, and the next chain shows both in one batch', async () => {
    let skipNext = false
    let rig: any
    try {
      jest.isolateModules(() => {
        jest.doMock('@warfog/crafter', () => {
          const actual = jest.requireActual('@warfog/crafter') as any
          return {
            ...actual,
            createFreeContainer: (options: any) => {
              const owner = actual.createFreeContainer(options)
              return {
                container: owner.container,
                reconcile: (entry: any) => owner.reconcile(entry),
                applyBatch: (batch: any) => owner.applyBatch(batch),
                writeStep: (patches: any, entry: any) => {
                  // to the output, a step that never ran
                  if (skipNext && patches.length > 0) { skipNext = false; return }
                  owner.writeStep(patches, entry)
                },
              }
            },
          }
        })
        rig = require('./view-rig')
      })
      const { f, errors } = rig.game()
      const before = rig.repOf(f)
      const batches = rig.batchesOf(f.representationContainer)
      skipNext = true
      await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'setText', payload: [0, 'A'] })
      expect(skipNext).toBe(false)
      expect(errors).toHaveLength(1)
      endsWithInternal(errors[0])
      expect(rig.repOf(f)).toEqual(before)
      expect(batches).toHaveLength(0)

      await f.actions.setTitle('next')
      expect(f.representation.title).toBe('next')
      expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
      expect(f.representation.openCount).toBe(3)
      expect(batches).toHaveLength(1)
      expect(errors).toHaveLength(1)
    } finally {
      jest.dontMock('@warfog/crafter')
    }
  })

  it('DV31 VW11 an internal error of the engine and a view that faults in the same flush: both are told, nothing of the step is shown', async () => {
    try {
      const { rig, flag } = faultingFeed()
      // `shows(faults[0][2])`, written with the `view` of the isolated registry
      const { f, errors } = rig.game(({ data }: any) => ({
        title: data.title,
        open: rig.view(data.todos).map((t: any) => { if (t.text === 'boom') throw boom; return { text: t.text } }),
      }))
      const before = rig.repOf(f)
      flag.up = true
      await f.actions.setText(0, 'boom')
      expect(flag.up).toBe(false)
      expect(errors.map((e: any) => e.code).sort()).toEqual(['PROJECTION_FUNCTION_THREW', 'PROJECTION_INTERNAL'])
      expect(rig.repOf(f)).toEqual(before)
    } finally {
      jest.dontMock('@warfog/projections/owner')
    }
  })
})

describe('a result that is not a plain object (V10, VW9, VW15)', () => {
  const invalid: Array<[string, (data: any) => unknown]> = [
    ['undefined', () => undefined],
    ['null', () => null],
    ['an array', () => []],
    ['a text', () => 'bad'],
    ['a Map', () => new Map([['title', 'bad']])],
    ['an instance of a class', () => new (class Shown { readonly title = 'bad' })()],
    ['the model itself', data => data],
  ]

  it.each(invalid)('V10 VW9 a later result that is %s: refused as on an instance with no view, nothing of the run is shown; the next chain lands', async (_name, value) => {
    const make = standard()
    const { f, errors } = game(({ data }: any) => (data.title === 'bad' ? value(data) : make({ data })))
    const twin = game(({ data }: any) => (data.title === 'bad' ? value(data) : { title: data.title }))
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    await f.actions.setTitle('bad')
    await twin.f.actions.setTitle('bad')
    expect(errors).toHaveLength(1)
    expect(twin.errors).toHaveLength(1)
    expect(errors[0].code).toBeDefined()
    expect(errors[0].code).toBe(twin.errors[0].code)
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)

    await f.actions.all({ type: 'setTitle', payload: 'after' }, { type: 'toggle', payload: 0 })
    expect(f.representation.title).toBe('after')
    expect(textsOf(f.representation.open)).toEqual(['b', 'c'])
    expect(batches).toHaveLength(1)
    expect(errors).toHaveLength(1)
  })

  it('VW15 a later result that is the root of the representation itself: PROJECTION_VIEWS_CHANGED, nothing is shown stale in silence', async () => {
    const make = standard()
    let inst: any
    const built = game(({ data }: any) => (data.title === 'root' ? inst.representation : make({ data })))
    inst = built.f
    const before = repOf(inst)
    await inst.actions.all({ type: 'setTitle', payload: 'root' }, { type: 'toggle', payload: 0 })
    expect(built.errors).toHaveLength(1)
    expectError(built.errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(repOf(inst)).toEqual(before)

    await inst.actions.setTitle('after')
    expect(inst.representation.title).toBe('after')
    expect(textsOf(inst.representation.open)).toEqual(['b', 'c'])
  })
})
