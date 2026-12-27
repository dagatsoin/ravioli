/**
 * On random steps, the representation with views equals that of a twin whose transformation writes the same lists with
 * plain arrays, ids apart; one batch per chain at most (spec/VIEWS.md, lot V1b). Written before any code.
 * "Views that come and go" belong to lot V1d.
 */
import { batchesOf, game, quiet, repOf, view } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const open = (t: any): boolean => !t.done
const row = (t: any): any => ({ text: t.text, due: t.due })
const close = (u: any, c: any): boolean => Math.abs(u.x - c.px) < 50
const unit = (u: any, c: any): any => ({ name: u.name, dx: u.x - c.px })

const withViews = ({ data }: any): any => ({
  title: data.title,
  open: view(data.todos).where(open).map(row).orderBy('due'),
  latest: view(data.todos).map(row).orderBy('due', 'desc'),
  texts: view(data.todos).map(row),
  openCount: view(data.todos).where(open).count(),
  near: view(data.units).with({ px: data.player.x }).where(close).map(unit),
})

const withArrays = ({ data }: any): any => {
  const todos = data.todos.toArray()
  const c = { px: data.player.x }
  return {
    title: data.title,
    open: todos.filter(open).map(row).sort((a: any, b: any) => a.due - b.due),
    latest: todos.map(row).sort((a: any, b: any) => b.due - a.due),
    texts: todos.map(row),
    openCount: todos.filter(open).length,
    near: data.units.toArray().filter((u: any) => close(u, c)).map((u: any) => unit(u, c)),
  }
}

const noIds = (v: any): any => JSON.parse(JSON.stringify(v, (key, value) => (key === '$id' ? undefined : value)))

/** A fixed generator: a failure names its seed. */
function generator(seed: number): (n: number) => number {
  let s = seed
  return n => {
    // exact in a double: s < 2^31 and 48271 < 2^16
    s = (s * 48271) % 2147483647
    return Math.floor((s / 2147483647) * n)
  }
}

/** One step, as a list of arguments that both instances take. */
function draw(next: (n: number) => number, size: number): [string, ...unknown[]] {
  const i = size === 0 ? 0 : next(size)
  switch (next(9)) {
    case 0: return ['addTodo', 't' + next(100), next(5)]
    case 1: return size === 0 ? ['setTitle', 'e'] : ['removeTodo', i]
    case 2: return size === 0 ? ['setTitle', 'f'] : ['toggle', i]
    case 3: return size === 0 ? ['setTitle', 'g'] : ['setText', i, 'x' + next(100)]
    case 4: return size === 0 ? ['setTitle', 'h'] : ['setDue', i, next(5)]
    case 5: return ['reverse']
    case 6: return ['movePlayer', next(120), 0]
    case 7: return ['moveUnit', next(3), next(120), 0]
    default: return ['setTitle', 'title' + next(4)]
  }
}

it.todo('with views that come and go under a random condition (V1d)')

describe('equivalence with plain arrays', () => {
  it.each([1, 2, 3, 4, 5])('VW10 VW5 random steps, seed %i: the representation equals that of the twin with plain arrays, one batch per chain at most', async seed => {
    const next = generator(seed)
    const views = game(withViews)
    const arrays = game(withArrays)
    const batches = batchesOf(views.f.representationContainer)
    expect(noIds(repOf(views.f))).toEqual(noIds(repOf(arrays.f)))
    for (let step = 0; step < 120; step++) {
      const [name, ...args] = draw(next, views.f.model.todos.length)
      const before = batches.length
      await views.f.actions[name](...args)
      await arrays.f.actions[name](...args)
      expect([step, name, noIds(repOf(views.f))]).toEqual([step, name, noIds(repOf(arrays.f))])
      expect(batches.length - before).toBeLessThanOrEqual(1)
    }
    expect(views.errors).toEqual([])
  })
})
