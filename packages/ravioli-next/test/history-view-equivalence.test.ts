/**
 * Time travel and the views: the harness (spec/TIME-TRAVEL-VIEWS.md, TV1 to TV4, TV14; tests TV-T29 and TV-T30). At every
 * state visited, back and forward, with and without a join, the rows of the views equal a plain array transformation of the
 * same model state: same ids, same order, same fields. A failure names its seed and its call.
 */
import { draw, drawYard, found, generator, go, idsOf, noIds, timed, withArrays, withViews, written, yard, yardInput } from './history-view-rig'
import type { Timed } from './history-view-rig'
import { batchesOf, quiet, repOf, rowId, rowsOf } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

interface World {
  views: Timed
  arrays: Timed
  /** the keys of the representation that are lists of rows */
  lists: string[]
  /** for a list, the items the plain function keeps, in its order, read from the model of the instance with views */
  kept: Record<string, (model: any) => any[]>
  draw(next: (n: number) => number): [string, ...unknown[]]
  /** called before an action, gives what to record for the step it makes */
  note(name: string, args: unknown[]): unknown
}

/** A navigation that was made: the steps it crossed are `from+1..to`, or `to+1..from`. */
interface Crossed { from: number; to: number; notes: Map<number, any> }

/** The three rounds, every call made on both instances; returns the navigations made. */
async function walk(world: World, seed: number): Promise<Crossed[]> {
  const { views, arrays } = world
  const next = generator(seed)
  const batches = batchesOf(views.f.representationContainer)
  const rec = new Map<number, any>([[0, noIds(repOf(views.f))]])
  const notes = new Map<number, any>()
  const crossed: Crossed[] = []
  let call = 0

  const check = (where: string, before: number): void => {
    const f = views.f
    expect([where, noIds(repOf(f))]).toEqual([where, noIds(repOf(arrays.f))])
    for (const key of world.lists) {
      const items = world.kept[key]
      if (items === undefined) continue
      expect([where, key, idsOf(f, key)]).toEqual([where, key, items(f.model).map((item: any) => rowId(key, f.idOf(item)))])
    }
    expect([where, batches.length - before <= 1]).toEqual([where, true])
  }

  const rowsById = (): Array<Map<string, unknown>> =>
    world.lists.map(key => new Map(rowsOf(views.f.representation[key]).map((r: any) => [views.f.idOf(r), r] as [string, unknown])))

  const navigate = (to: number): void => {
    const from = views.f.stepId
    const where = `seed ${seed}, call ${++call}: go from ${from} to ${to}`
    const held = rowsById()
    const before = batches.length
    go(views.f, to)
    go(arrays.f, to)
    check(where, before)
    expect([where, noIds(repOf(views.f))]).toEqual([where, rec.get(to)])
    const swapped: string[] = []
    rowsById().forEach((rows, i) => rows.forEach((row, id) => {
      if (held[i].has(id) && held[i].get(id) !== row) swapped.push(`${world.lists[i]} ${id}`)
    }))
    expect([where, swapped]).toEqual([where, []])
    if (from !== to) crossed.push({ from, to, notes })
  }

  const act = async (): Promise<void> => {
    const [name, ...args] = world.draw(next)
    const where = `seed ${seed}, call ${++call}: ${name}(${JSON.stringify(args)})`
    const noted = world.note(name, args)
    const step = views.f.stepId
    const before = batches.length
    await views.f.actions[name](...args)
    await arrays.f.actions[name](...args)
    check(where, before)
    if (views.f.stepId !== step) {
      rec.set(views.f.stepId, noIds(repOf(views.f)))
      notes.set(views.f.stepId, noted)
    }
  }

  const drawn = (): number => {
    const { oldest, tip } = views.f.history
    return oldest + next(tip - oldest + 1)
  }

  const home = (): void => { navigate(views.f.history.tip) }

  check(`seed ${seed}, at creation`, batches.length)
  for (let i = 0; i < 60; i++) await act()
  for (let i = 0; i < 200; i++) navigate(drawn())
  home()
  for (let i = 0; i < 20; i++) {
    navigate(drawn())
    home()
    await act()
  }
  expect(views.errors).toEqual([])
  expect(arrays.errors).toEqual([])
  return crossed
}

/** The notes of the steps a navigation crossed, in the order of the steps. */
const between = ({ from, to, notes }: Crossed): any[] => {
  const low = Math.min(from, to)
  const out: any[] = []
  for (let k = low + 1; k <= Math.max(from, to); k++) out.push(notes.get(k))
  return out
}

const removedAndAddedAgain = (c: Crossed): boolean => {
  const removed = new Set<string>()
  for (const note of between(c)) {
    if (note?.removed !== undefined) removed.add(note.removed)
    if (note?.added !== undefined && removed.has(note.added)) return true
  }
  return false
}

describe('equivalence with plain arrays at every state visited', () => {
  // what every seed of a case crossed: its coverage is judged over the five together, after them
  const game: Crossed[] = []
  const yards: Crossed[] = []

  it.each([1, 2, 3, 4, 5])('TV-T29 [TV1 to TV4, TV14] the game, seed %i: actions and navigations, the views equal the plain arrays', async seed => {
    const views = timed(withViews, { history: 32 })
    const arrays = timed(withArrays, { history: 32 })
    const todos = (model: any): any[] => model.todos.toArray()
    const crossed = await walk({
      views,
      arrays,
      lists: ['open', 'latest', 'texts', 'near'],
      kept: {
        open: model => todos(model).filter((t: any) => !t.done).sort((a: any, b: any) => a.due - b.due),
        latest: model => todos(model).slice().sort((a: any, b: any) => b.due - a.due),
        texts: todos,
      },
      draw: next => draw(next, views.f.model.todos.length),
      note: name => name,
    }, seed)
    game.push(...crossed)
  })

  it('TV-T29 coverage over seeds 1-5: a go back over a removeTodo, one forward over an addTodo, one across ten steps', () => {
    expect(game.some(c => c.to < c.from && between(c).includes('removeTodo'))).toBe(true)
    expect(game.some(c => c.to > c.from && between(c).includes('addTodo'))).toBe(true)
    expect(game.some(c => Math.abs(c.to - c.from) >= 10)).toBe(true)
  })

  it.each([1, 2, 3, 4, 5])('TV-T30 [TV1 to TV3; JN13] the yard with two joins, seed %i: actions and navigations, the views equal the plain arrays', async seed => {
    const input = (): any => yardInput(['a', 'b', 'c'], ['Oak', 'Ash'])
    const views = yard(found, { history: 32 }, input())
    const arrays = yard(written, { history: 32 }, input())
    const crossed = await walk({
      views,
      arrays,
      lists: ['entities'],
      kept: { entities: model => model.entities.toArray() },
      draw: next => drawYard(next, views.f.model.entities.length, views.f.model.prefabs.length),
      note: (name, args) => {
        if (name === 'removePrefab') return { removed: views.f.idOf(views.f.model.prefabs.at(args[0] as number)) }
        if (name === 'addPrefab' && !views.f.model.prefabs.getById(args[0] as string)) return { added: args[0] }
        return undefined
      },
    }, seed)
    yards.push(...crossed)
  })

  it('TV-T30 coverage over seeds 1-5: a go across a prefab removed and added again under its id', () => {
    expect(yards.some(removedAndAddedAgain)).toBe(true)
  })
})
