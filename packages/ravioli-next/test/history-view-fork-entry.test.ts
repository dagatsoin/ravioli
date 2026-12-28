/**
 * Time travel with no view across forks, the views entry loaded or not (spec/TIME-TRAVEL-VIEWS.md, TV22; tests TV-T57 and
 * TV-T58). Two module registries, as history-views-entry.test.ts: A requires `r5-rig` and `history-rig` only, B requires the
 * views entry first. Nothing of the package is imported statically: the slot of the views of A stays empty. Red while
 * `fork()` is missing.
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

/** The scenario of TV-T57: what the instance shows after each call. */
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
      containerEpoch: f.container.epoch,
      batchId: f.container.batchId,
      forkFrom: f.container.forkFrom,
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
    ['fork() from the past', () => f.fork()],
    ['setCount(3)', () => f.actions.setCount(3)],
    ['rewindTo(1)', () => f.rewindTo(1)],
    ['fastForward()', () => f.fastForward()],
    ['fork() at the tip', () => f.fork()],
    ['restore', () => f.restore(afterOne)],
    ['setCount(4)', () => f.actions.setCount(4)],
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
  expect(a).toHaveLength(15)
  expect(b).toEqual(a)
}

it('TV-T57 [TV22] across forks and a restore an instance with no view is the same with the views entry loaded or not', async () => {
  await same(withShow)
})

it('TV-T57 [TV22] the same with no transformation', async () => {
  await same(withNone)
})

it('TV-T57 [TV22] the same with a static transformation', async () => {
  await same(withStatic)
})

it('TV-T58 [TV22; VE8, RS13] slot empty, a chain at the arrival of a fork: the error of VE8, the fork stands, the representation as before', async () => {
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
  expect(errors).toHaveLength(2)

  expect(f.fork()).toBeUndefined()
  expect([f.epoch, f.stepId, f.detached]).toEqual([1, 1, false])
  expect(errors.map(e => e.message)).toEqual([NOT_LOADED, NOT_LOADED, NOT_LOADED])
  expect(a.r5.repOf(f)).toEqual(before)

  await f.actions.setTitle('z')
  expect(a.r5.repOf(f)).toEqual({ title: 'z' })
  expect(errors).toHaveLength(3)
})
