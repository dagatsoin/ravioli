/**
 * Time travel and the views, lot 2: the harness with forks and jumps (spec/TIME-TRAVEL-VIEWS.md, TV16, TV18, TV19, TV23;
 * tests TV-T55 and TV-T56; seeds 1 to 5, and three more for the yard, 27, 28 and 36, in TV-T56). After every move the rows of the views equal a plain array transformation of the same model
 * state: same ids, same order, same fields. A failure names its seed and its move. Red while `fork()` is missing.
 */
import { code, draw, drawYard, found, generator, go, idsOf, noIds, timed, withArrays, withViews, written, yard, yardInput } from './history-view-rig'
import type { Timed } from './history-view-rig'
import { batchesOf, quiet, repOf, rowId, rowsOf, wireOf } from './view-rig'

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
  /** check (5): a row that lives through a go, a fork or a restore is the same object */
  identity: boolean
}

interface Note { noted: any; afterJump: boolean }

/** A `go` that moved: the notes of the steps it crossed, and what had happened before it. */
interface Went { from: number; to: number; crossed: Note[]; overFork: boolean; afterFork: boolean }

interface Seen { pastForks: number; tipForks: number; restores: number; goes: Went[] }
const nothingSeen = (): Seen => ({ pastForks: 0, tipForks: 0, restores: 0, goes: [] })

/** The four hundred moves, every one made on both instances; adds to `seen` what the seed did. */
async function play(world: World, seed: number, seen: Seen): Promise<void> {
  const { views, arrays } = world
  const next = generator(seed)
  const batches = batchesOf(views.f.representationContainer)
  const rec = new Map<number, any>([[0, noIds(repOf(views.f))]])
  const notes = new Map<number, Note>()
  /** the steps a fork was made on, those still in the path */
  let forkSteps: number[] = []
  let forks = 0
  let restores = 0

  const rowsById = (): Array<Map<string, unknown>> =>
    world.lists.map(key => new Map(rowsOf(views.f.representation[key]).map((r: any) => [views.f.idOf(r), r] as [string, unknown])))

  /** checks (1) to (4) and (7) */
  const check = (where: string, before: number): void => {
    const f = views.f
    expect([where, noIds(repOf(f))]).toEqual([where, noIds(repOf(arrays.f))])
    expect([where, noIds(repOf(f))]).toEqual([where, rec.get(f.stepId)])
    for (const key of world.lists) {
      const items = world.kept[key]
      if (items === undefined) continue
      expect([where, key, idsOf(f, key)]).toEqual([where, key, items(f.model).map((item: any) => rowId(key, f.idOf(item)))])
    }
    expect([where, batches.length - before <= 1]).toEqual([where, true])
    expect([where, f.epoch]).toEqual([where, forks + restores])
  }

  /** check (5) */
  const identity = (where: string, held: Array<Map<string, unknown>>): void => {
    if (!world.identity) return
    const swapped: string[] = []
    rowsById().forEach((rows, i) => rows.forEach((row, id) => {
      if (held[i].has(id) && held[i].get(id) !== row) swapped.push(`${world.lists[i]} ${id}`)
    }))
    expect([where, swapped]).toEqual([where, []])
  }

  const navigate = (move: number): void => {
    const { oldest, tip } = views.f.history
    const from = views.f.stepId
    const to = oldest + next(tip - oldest + 1)
    const where = `seed ${seed}, move ${move}: go from ${from} to ${to}`
    const held = rowsById()
    const before = batches.length
    go(views.f, to)
    go(arrays.f, to)
    check(where, before)
    identity(where, held)
    if (from === to) return
    const low = Math.min(from, to)
    const high = Math.max(from, to)
    const crossed: Note[] = []
    for (let k = low + 1; k <= high; k++) {
      const note = notes.get(k)
      if (note !== undefined) crossed.push(note)
    }
    seen.goes.push({ from, to, crossed, overFork: forkSteps.some(k => low <= k && k < high), afterFork: forks > 0 })
  }

  const fork = (move: number): void => {
    const where = `seed ${seed}, move ${move}: fork() at ${views.f.stepId}`
    if (views.f.detached) seen.pastForks++
    else seen.tipForks++
    const held = rowsById()
    const before = batches.length
    views.f.fork()
    arrays.f.fork()
    forks++
    const step = views.f.stepId
    for (const k of Array.from(rec.keys())) if (k > step) rec.delete(k)
    for (const k of Array.from(notes.keys())) if (k > step) notes.delete(k)
    forkSteps = forkSteps.filter(k => k < step).concat(step)
    check(where, before)
    identity(where, held)
    // check (6)
    expect([where, batches.length - before]).toEqual([where, 0])
  }

  const restore = (move: number): void => {
    const where = `seed ${seed}, move ${move}: restore at ${views.f.stepId}`
    const held = rowsById()
    const before = batches.length
    const showed = noIds(repOf(views.f))
    views.f.restore(wireOf(views.f))
    arrays.f.restore(wireOf(arrays.f))
    restores++
    seen.restores++
    rec.clear()
    rec.set(0, showed)
    notes.clear()
    forkSteps = []
    check(where, before)
    identity(where, held)
  }

  const act = async (move: number): Promise<void> => {
    const [name, ...args] = world.draw(next)
    const where = `seed ${seed}, move ${move}: ${name}(${JSON.stringify(args)})`
    const before = batches.length
    if (views.f.detached) {
      expect([where, code(() => views.f.actions[name](...args))]).toEqual([where, 'DETACHED_READONLY'])
      expect([where, code(() => arrays.f.actions[name](...args))]).toEqual([where, 'DETACHED_READONLY'])
      check(where, before)
      return
    }
    const noted = world.note(name, args)
    const step = views.f.stepId
    await views.f.actions[name](...args)
    await arrays.f.actions[name](...args)
    if (views.f.stepId !== step) {
      rec.set(views.f.stepId, noIds(repOf(views.f)))
      notes.set(views.f.stepId, { noted, afterJump: forks + restores > 0 })
    }
    check(where, before)
  }

  check(`seed ${seed}, at creation`, batches.length)
  for (let move = 1; move <= 400; move++) {
    // of 30: one restore (when attached), three forks, thirteen actions, thirteen goes
    const kind = next(30)
    if (kind === 0 && !views.f.detached) restore(move)
    else if (kind >= 1 && kind <= 3) fork(move)
    // a restore drawn while detached is an action instead
    else if (kind <= 16) await act(move)
    else navigate(move)
  }
  expect(views.errors).toEqual([])
  expect(arrays.errors).toEqual([])
}

const removedAndAddedAgain = (crossed: Note[]): boolean => {
  const removed = new Set<string>()
  for (const { noted } of crossed) {
    if (noted?.removed !== undefined) removed.add(noted.removed)
    if (noted?.added !== undefined && removed.has(noted.added)) return true
  }
  return false
}

describe('equivalence with plain arrays across forks and jumps', () => {
  // what every seed of a case did: its coverage is judged over all its seeds together, after them
  const game = nothingSeen()
  const yards = nothingSeen()

  it.each([1, 2, 3, 4, 5])('TV-T55 [TV16, TV18, TV19, TV23] the game, seed %i: actions, goes, forks and restores, the views equal the plain arrays', async seed => {
    const views = timed(withViews, { history: 32 })
    const arrays = timed(withArrays, { history: 32 })
    const todos = (model: any): any[] => model.todos.toArray()
    await play({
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
      identity: true,
    }, seed, game)
  })

  it('TV-T55 [Daniel-2] coverage over seeds 1-5: a fork from the past, one at the tip, a go across a fork step, a go back over a later addTodo, a restore', () => {
    expect(game.pastForks).toBeGreaterThan(0)
    expect(game.tipForks).toBeGreaterThan(0)
    expect(game.goes.some(g => g.overFork)).toBe(true)
    expect(game.goes.some(g => g.to < g.from && g.crossed.some(n => n.noted === 'addTodo' && n.afterJump))).toBe(true)
    expect(game.restores).toBeGreaterThan(0)
  })

  // 27, 28 and 36 are there for the coverage below; no seed leaves the sample (TV-T56)
  it.each([1, 2, 3, 4, 5, 27, 28, 36])('TV-T56 [TV16, TV18; JN13] the yard with two joins, seed %i: actions, goes, forks and restores, the views equal the plain arrays', async seed => {
    const input = (): any => yardInput(['a', 'b', 'c'], ['Oak', 'Ash'])
    const views = yard(found, { history: 32 }, input())
    const arrays = yard(written, { history: 32 }, input())
    await play({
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
      identity: false,
    }, seed, yards)
  })

  it('TV-T56 coverage over seeds 1-5, 27, 28 and 36: a fork from the past, and a go after a fork across a prefab removed and added again', () => {
    expect(yards.pastForks).toBeGreaterThan(0)
    expect(yards.goes.some(g => g.afterFork && removedAndAddedAgain(g.crossed))).toBe(true)
  })
})
