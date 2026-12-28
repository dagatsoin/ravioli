/**
 * A state saved with its ids, restored in a new life of the application, no longer makes the next creations fail
 * (../../crafter/spec/FREE-RANK.md, section 5, FR-R1 to FR-R3; FR1). A life is a new `build`, with the same default origin.
 * A saved state is `wireOf(f)`: the model in wire form, which carries the ids.
 *
 * Red today: life 1 adds three todos (`o:1:0`, `o:2:0`, `o:3:0`); a later life restores them in a batch 1, and its next
 * add mints `o:2:0`, held: the step fails (`failed` holds it, no batch, so every next try fails the same way).
 *
 * The scenarios are written against lot 2's behaviour and are judged on DEV2 (`dev` after lot 2's merge, which this
 * branch takes before the code): the key is `<epoch>.<batch + 1>`, a `restore` lands on the step of its outcome, a `reset`
 * on 0.
 *  - FR-R3 by a `reset` needs DEV2: there it is red before the code (traced by reading, not run). If it is green on DEV2
 *    before the code, it is titled a guard too.
 *  - FR-R3 by a `restore` with its outcome is a guard: on DEV2 it is green before the code, the outcome protects (on
 *    `1e7b62b`, without lot 2, it is red as the others are).
 */
import { boardBase, boardInput, build, idOf, quiet, wireOf } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const life = (history: boolean): any => build(boardBase(), boardInput(), { history }).f

const idsOf = (f: any): string[] => f.model.todos.toArray().map((t: any) => idOf(t))

/** Three adds; each is a step that creates one todo, ids distinct, the todos of the restored state keeping their ids. */
async function adds(f: any, prefix: string): Promise<void> {
  const restored = idsOf(f)
  for (let i = 0; i < 3; i++) {
    const before = f.model.todos.length
    const label = `${prefix}${i}`
    await f.actions.addTodo(label)
    expect([label, f.lastProposal.status, f.lastProposal.failed]).toEqual([label, 'stepped', []])
    expect(f.model.todos.length).toBe(before + 1)
    expect(f.model.todos.at(before).label).toBe(label)
    const ids = idsOf(f)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.slice(0, restored.length)).toEqual(restored)
  }
}

/** Life 1: from the creation state, three adds. */
async function firstLife(history: boolean): Promise<any> {
  const f = life(history)
  f.restore(wireOf(f))
  await adds(f, 'first')
  return f
}

/** A new life put on `saved`, with the ids it carries. */
function restored(history: boolean, saved: any): any {
  const f = life(history)
  f.restore(saved)
  expect(idsOf(f)).toEqual(saved.data.todos.$list.map((c: any) => c.$id))
  return f
}

describe('a state saved with its ids, restored in a new life', () => {
  it.each([['off', false], ['on', true]] as Array<[string, boolean]>)('[FR1] FR-R1: history %s: the second life goes on, and the third', async (_name, history) => {
    const one = await firstLife(history)
    const two = restored(history, wireOf(one))
    await adds(two, 'second')
    const three = restored(history, wireOf(two))
    await adds(three, 'third')
    expect(three.model.todos.length).toBe(12)
  })

  it('[FR1] FR-R2: a life that restores with the outcome and saves at once saves without one; the next life goes on', async () => {
    const one = await firstLife(false)
    const two = restored(false, wireOf(one, { outcome: one.lastProposal }))
    expect(two.lastProposal).toBeUndefined() // the premise: a restore leaves no outcome to save
    const three = restored(false, wireOf(two, { outcome: two.lastProposal }))
    await adds(three, 'third')
  })

  it('[FR1] FR-R3: a life that landed twice, the second landing bringing the number down (restore, adds, reset on its own state, adds), and the one after it', async () => {
    const one = await firstLife(false)
    const two = restored(false, wireOf(one, { outcome: one.lastProposal }))
    await adds(two, 'second')
    const alive = idsOf(two)
    expect(alive).toHaveLength(9)
    two.reset(wireOf(two).data)
    expect(two.stepId).toBe(0)
    expect(idsOf(two)).toEqual(alive)
    await adds(two, 'after')
    expect(two.lastProposal.step).toBe(3)
    const three = restored(false, wireOf(two, { outcome: two.lastProposal }))
    await adds(three, 'third')
  })

  it('[FR1] FR-R3 guard, green before the code: the outcome protects (restore, adds, a revert to its own first save, adds, and the life after it)', async () => {
    const one = await firstLife(false)
    const two = restored(false, wireOf(one, { outcome: one.lastProposal }))
    await adds(two, 'second')
    const firstSave = wireOf(two, { outcome: two.lastProposal })
    const saved = idsOf(two)
    await adds(two, 'more')
    two.restore(firstSave)
    expect(idsOf(two)).toEqual(saved)
    await adds(two, 'after')
    const three = restored(false, wireOf(two, { outcome: two.lastProposal }))
    await adds(three, 'third')
  })
})
