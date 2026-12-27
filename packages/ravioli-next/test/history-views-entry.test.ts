/**
 * Time travel with no view, the views entry loaded or not (spec/TIME-TRAVEL-VIEWS.md, TV15; tests TV-T31 to TV-T34). Two
 * module registries: A requires `r5-rig` and `history-rig` only, B requires the views entry first. Nothing of the package is
 * imported statically: the slot of the views of A stays empty.
 */
export {}

beforeEach(() => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined)
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => { jest.restoreAllMocks() })

interface Registry { r5: any; history: any; view: (collection: unknown) => any }

function registry(loaded: boolean): Registry {
  let made!: Registry
  jest.isolateModules(() => {
    const entry = loaded ? require('../src/views') : undefined
    const r5 = require('./r5-rig')
    const history = require('./history-rig')
    made = { r5, history, view: loaded ? entry.view : require('@warfog/projections').view }
  })
  return made
}

/** VE8, word for word. */
const NOT_LOADED = "[RAVIOLI] A chain stands at `/open`. The views are not loaded: import `view` from '@warfog/ravioli-next/views'."

interface Declared { factory: any; runs(): number; shown(f: any): unknown }
type Declare = (r: Registry) => Declared

const plain = (value: unknown): any => JSON.parse(JSON.stringify(value, (key, v) => (key === '$id' ? undefined : v)))

const withShow: Declare = ({ r5 }) => {
  const c = r5.counting(r5.show)
  return { factory: r5.boardBase().setRepresentation(c.fn), runs: () => c.calls.n, shown: f => plain(r5.repOf(f)) }
}
const withNone: Declare = ({ r5 }) => ({ factory: r5.boardBase(), runs: () => 0, shown: f => plain(r5.repOf(f)) })
const withStatic: Declare = ({ r5 }) => {
  let runs = 0
  return {
    factory: r5.boardBase().setStaticRepresentation(({ data }: any) => { runs++; return { kind: 'static', title: data.title } }),
    runs: () => runs,
    shown: f => plain(f.representation),
  }
}

/** The scenario of TV-T32: what the instance shows after each call. */
async function scenario(r: Registry, make: Declare): Promise<any[]> {
  const { factory, runs, shown } = make(r)
  const errors: unknown[] = []
  const { f, journal } = r.history.hist(16, factory, r.r5.boardInput(), { onError: (e: unknown) => { errors.push(e) } })
  const model = r.r5.batchesOf(f.container)
  const rep = r.r5.batchesOf(f.representationContainer)
  const trace: any[] = []
  const take = (call: string): void => {
    trace.push({
      call,
      snapshot: plain(r.r5.getSnapshot(f.model)),
      controlStates: r.history.sorted(f.controlStates),
      rep: shown(f),
      stepId: f.stepId,
      epoch: f.epoch,
      detached: f.detached,
      length: f.history.length,
      oldest: f.history.oldest,
      tip: f.history.tip,
      modelBatches: model.length,
      repBatches: rep.length,
      lastIsStep: model.length === 0 ? undefined : model[model.length - 1].id === f.history.lastStepBatch,
      journal: journal.map((o: any) => [o.status, o.step]),
      errors: errors.length,
      runs: runs(),
    })
  }
  take('create')
  let afterOne: any
  const calls: Array<[string, () => unknown]> = [
    ['setCount(1)', async () => { await f.actions.setCount(1); afterOne = r.r5.wireOf(f) }],
    ["addTodo('d')", () => f.actions.addTodo('d')],
    ['toggle(0)', () => f.actions.toggle(0)],
    ['removeFirst()', () => f.actions.removeFirst()],
    ['never()', () => f.actions.never()],
    ["setTitle('t')", () => f.actions.setTitle('t')],
    ['rewindTo(2)', () => f.rewindTo(2)],
    ['fastForward(4)', () => f.fastForward(4)],
    ['rewindTo(0)', () => f.rewindTo(0)],
    ['fastForward()', () => f.fastForward()],
    ['setCount(3)', () => f.actions.setCount(3)],
    ['restore', () => f.restore(afterOne)],
  ]
  for (const [name, call] of calls) {
    await call()
    take(name)
  }
  return trace
}

async function same(make: Declare): Promise<void> {
  const a = await scenario(registry(false), make)
  const b = await scenario(registry(true), make)
  expect(a).toHaveLength(13)
  expect(b).toEqual(a)
}

it('TV-T31 [TV15; VE8] the two registries differ: without the entry a view throws the sentence of VE8 at create, with it the rows show', () => {
  const viewing = (r: Registry): any =>
    r.r5.boardBase().setRepresentation(({ data }: any) => ({ title: data.title, open: r.view(data.todos) }))
  const a = registry(false)
  const b = registry(true)
  let error: any
  try { a.history.hist(true, viewing(a)) } catch (e) { error = e }
  expect(error?.code).toBe('INVALID_VALUE')
  expect(error?.message).toBe(NOT_LOADED)
  const { f } = b.history.hist(true, viewing(b))
  expect(Array.from(f.representation.open as Iterable<any>, row => row.label)).toEqual(['a', 'b', 'c'])
})

it('TV-T32 [TV15] an instance with a history and no view is the same with the views entry loaded or not', async () => {
  await same(withShow)
})

it('TV-T33 [TV15] the same with no transformation', async () => {
  await same(withNone)
})

it('TV-T33 [TV15] the same with a static transformation', async () => {
  await same(withStatic)
})

it('TV-T34 [TV15; VE8, TV7] slot empty, a chain in the result of a visit: the error of VE8, the navigation stands, the representation as before', async () => {
  const a = registry(false)
  const errors: any[] = []
  const factory = a.r5.boardBase().setRepresentation(({ data }: any) =>
    data.title === 'v' ? { title: data.title, open: a.view(data.todos) } : { title: data.title })
  const { f } = a.history.hist(true, factory, a.r5.boardInput(), { onError: (e: unknown) => { errors.push(e) } })
  await f.actions.setTitle('v')
  expect(errors.map(e => e.message)).toEqual([NOT_LOADED])
  await f.actions.setTitle('w')
  expect(a.r5.repOf(f)).toEqual({ title: 'w' })

  const before = a.r5.repOf(f)
  f.rewindTo(1)
  expect(f.stepId).toBe(1)
  expect(errors.map(e => e.message)).toEqual([NOT_LOADED, NOT_LOADED])
  expect(a.r5.repOf(f)).toEqual(before)

  f.rewindTo(0)
  expect(a.r5.repOf(f)).toEqual({ title: 'Board' })
  expect(errors).toHaveLength(2)
})
