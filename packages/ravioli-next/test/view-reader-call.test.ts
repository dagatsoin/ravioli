/**
 * A call started by a reader of the representation never meets a landing (spec/VIEWS.md, lot V1b: DV25). Written before
 * any code. The rows come from a view; every case asks that nothing be told to `onError` (never `reentrant`).
 */
import { batchesOf, game, gameBase, gameInput, quiet, repOf, standard, textsOf, view, wireOf } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const read = (f: any): void => { void f.representation.title; void textsOf(f.representation.open) }

type Reader = 'autorun' | 'subscribe' | 'tracker'
/** Calls `act` once, when a landing wakes the reader. */
function wakeOnce(f: any, kind: Reader, act: () => void): { arm(): void } {
  let armed = false
  const fire = (): void => { if (armed) { armed = false; act() } }
  const container = f.representationContainer
  if (kind === 'autorun') container.autorun(() => { read(f); fire() })
  else if (kind === 'subscribe') container.subscribe(() => fire())
  else {
    const tracker = container.tracker(() => fire())
    tracker.track(() => read(f))
  }
  return { arm: () => { armed = true } }
}

describe('a reader that a landing woke, the landing made inside its chain (DV25, 1)', () => {
  it.each(['autorun', 'subscribe'] as Reader[])('DV25 V23 an action called by a reader (%s) that a landing woke waits its turn: a chain of its own, a second batch', async kind => {
    const { f, errors } = game()
    let second: Promise<void> | undefined
    let shownAtCall = ''
    const reader = wakeOnce(f, kind, () => {
      second = f.actions.setTitle('second')
      shownAtCall = f.model.title
    })
    const batches = batchesOf(f.representationContainer)
    reader.arm()
    await f.actions.setText(0, 'A')
    await second
    expect(shownAtCall).toBe('Game')
    expect(f.representation.title).toBe('second')
    expect(textsOf(f.representation.open)).toEqual(['A', 'b', 'c'])
    expect(batches).toHaveLength(2)
    expect(errors).toEqual([])
  })
})

describe('the first run of an autorun of the representation (DV25, 2)', () => {
  it('DV25 P33 an action called there: the step is taken, its landing is made when that run is over and before autorun returns; one batch', async () => {
    const { f, errors } = game()
    const batches = batchesOf(f.representationContainer)
    let during: unknown
    let call: Promise<void> | undefined
    f.representationContainer.autorun(() => {
      read(f)
      if (call === undefined) {
        call = f.actions.toggle(0)
        during = [f.model.todos.at(0).done, textsOf(f.representation.open)]
      }
    })
    expect(during).toEqual([true, ['a', 'b', 'c']])
    expect(textsOf(f.representation.open)).toEqual(['b', 'c'])
    expect(f.representation.openCount).toBe(2)
    expect(batches).toHaveLength(1)
    await call
    expect(errors).toEqual([])
  })

  it('DV25 P33 two actions called there: one landing for both', async () => {
    const { f, errors } = game()
    const batches = batchesOf(f.representationContainer)
    let called = false
    f.representationContainer.autorun(() => {
      void f.representation.title
      if (!called) {
        called = true
        void f.actions.toggle(0)
        void f.actions.setTitle('after')
      }
    })
    expect(textsOf(f.representation.open)).toEqual(['b', 'c'])
    expect(f.representation.title).toBe('after')
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
  })

  it('DV25 P33 a restore called there: its landing is made when that run is over, one batch', async () => {
    const { f, errors } = game()
    const start = wireOf(f)
    await f.actions.toggle(0)
    const batches = batchesOf(f.representationContainer)
    let called = false
    f.representationContainer.autorun(() => {
      void f.representation.title
      if (!called) { called = true; f.restore(start) }
    })
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    expect(batches).toHaveLength(1)
    expect(errors).toEqual([])
  })
})

describe('a reader that a landing which waited woke (DV25, 4)', () => {
  it.each(['autorun', 'subscribe', 'tracker'] as Reader[])('DV25 P33 an action called by a reader (%s) that a landing which waited woke: the step is taken at once, its landing is a batch of its own, made before the outermost call returns', async kind => {
    const { f, errors } = game()
    let during: unknown
    const reader = wakeOnce(f, kind, () => {
      void f.actions.setTitle('second')
      during = [f.model.title, f.representation.title]
    })
    const batches = batchesOf(f.representationContainer)
    let called = false
    reader.arm()
    f.representationContainer.autorun(() => {
      void f.representation.title
      if (!called) { called = true; void f.actions.toggle(0) }
    })
    expect(during).toEqual(['second', 'Game'])
    expect(f.representation.title).toBe('second')
    expect(textsOf(f.representation.open)).toEqual(['b', 'c'])
    expect(batches).toHaveLength(2)
    expect(errors).toEqual([])
  })
})

describe('from a computed of the representation (DV25, 3: a pin of what is)', () => {
  it('DV25 an action called from a computed of the representation: TRANSACTION_IN_COMPUTED is an error of the chain, and the next chain lands the rows', async () => {
    // the pin, on a factory with no view: the step is taken there
    const plain = game(({ data }: any) => ({ title: data.title }))
    plain.f.representationContainer.computed(() => { void plain.f.actions.toggle(0); return 1 }).get()
    expect(plain.f.model.todos.at(0).done).toBe(true)

    const { f, errors } = game(standard())
    f.representationContainer.computed(() => { void f.actions.toggle(0); return 1 }).get()
    await Promise.resolve()
    expect(f.model.todos.at(0).done).toBe(true)
    expect(errors.map(e => e.code)).toEqual(['TRANSACTION_IN_COMPUTED'])
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    await f.actions.setTitle('after')
    expect(textsOf(f.representation.open)).toEqual(['b', 'c'])
    expect(f.representation.title).toBe('after')
  })
})

describe('a chain that fails while a landing waits (DV25, VW11)', () => {
  it('DV25 VW11 a view that faults while a landing waits: nothing of that wake phase is shown, told once; the next chain that lands shows all of it in one batch', async () => {
    const { f, errors } = game(({ data }: any) => ({
      title: data.title,
      open: view(data.todos).map((t: any) => { if (t.text === 'boom') throw new Error('boom'); return { text: t.text } }),
      openCount: view(data.todos).where((t: any) => !t.done).count(),
    }))
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    let called = false
    f.representationContainer.autorun(() => {
      void f.representation.title
      if (!called) {
        called = true
        void f.actions.setTitle('x')
        void f.actions.all({ type: 'toggle', payload: 1 }, { type: 'setText', payload: [0, 'boom'] })
      }
    })
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    expect(f.model.title).toBe('x')
    expect(errors.map(e => e.code)).toEqual(['PROJECTION_FUNCTION_THREW'])

    await f.actions.setText(0, 'mended')
    expect(f.representation.title).toBe('x')
    expect(textsOf(f.representation.open)).toEqual(['mended', 'b', 'c'])
    expect(f.representation.openCount).toBe(2)
    expect(batches).toHaveLength(1)
    expect(errors).toHaveLength(1)
  })

  it('DV25 DV26 a result that is invalid while a landing waits: both promises resolve, the refusal goes to console.error, nothing of that wake phase is shown; the next chain that lands shows all of it in one batch', async () => {
    const make = standard()
    const transformation = ({ data }: any): any => {
      const result = make({ data })
      return data.title === 'bad' ? { ...result, fn: () => 1 } : result
    }
    const create = (): any => gameBase().setRepresentation(transformation).create(gameInput(), { journal: () => {} })
    // the code of the refusal: the same call on a twin at rest, outside any reader
    const code = await create().actions.setTitle('bad').then(() => undefined, (e: any) => e.code)
    expect(code).toBeDefined()

    const f = create()
    const reported = console.error as jest.Mock
    reported.mockClear()
    const before = repOf(f)
    const batches = batchesOf(f.representationContainer)
    let a: Promise<void> | undefined
    let b: Promise<void> | undefined
    f.representationContainer.autorun(() => {
      void f.representation.title
      if (a === undefined) {
        a = f.actions.toggle(0)
        b = f.actions.setTitle('bad')
      }
    })
    expect(repOf(f)).toEqual(before)
    expect(batches).toHaveLength(0)
    await expect(a).resolves.toBeUndefined()
    await expect(b).resolves.toBeUndefined()
    expect(reported.mock.calls).toHaveLength(1)
    expect(reported.mock.calls[0][0].code).toBe(code)

    await f.actions.setTitle('after')
    expect(f.representation.title).toBe('after')
    expect(textsOf(f.representation.open)).toEqual(['b', 'c'])
    expect(batches).toHaveLength(1)
  })
})
