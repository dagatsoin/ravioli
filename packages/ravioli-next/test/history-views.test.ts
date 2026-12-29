/**
 * Time travel and the views: a view shows the state visited (spec/TIME-TRAVEL-VIEWS.md, TV1 to TV7, TV14; tests TV-T1 to
 * TV-T11, TV-T39 and TV-T40). The contract expects them green with no change of `src`: a red one is a finding.
 */
import { code, go, idsOf, nope, noIds, putTodo, sorted, timed, unmoved, withArrays, withViews } from './history-view-rig'
import { is, isAlive, isnt } from './r5-rig'
import {
  batchesOf, clear, expectError, newRuns, onRep, quiet, repOf, rowId, rowsOf, Sentence, standard, textsOf,
} from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

/** The five steps; `r[k]` and `ids[k]` taken after step k, `r[0]` and `ids[0]` before the first. */
async function fiveSteps(transformation: unknown = standard(newRuns())): Promise<{ f: any; errors: any[]; r: any[]; ids: string[][] }> {
  const { f, errors } = timed(transformation)
  const r: any[] = [noIds(repOf(f))]
  const ids: string[][] = [idsOf(f, 'open')]
  const acts: Array<() => Promise<void>> = [
    () => f.actions.setText(1, 'B'),
    () => f.actions.toggle(0),
    () => f.actions.setDue(2, 0),
    () => f.actions.addTodo('d', 2),
    () => f.actions.removeTodo(1),
  ]
  for (const act of acts) {
    await act()
    r.push(noIds(repOf(f)))
    ids.push(idsOf(f, 'open'))
  }
  return { f, errors, r, ids }
}

/** A visit of step k: the rows of the state visited, in one batch. */
function visits(f: any, batches: any[], k: number, r: any[], ids: string[][]): void {
  const before = batches.length
  go(f, k)
  expect([k, f.stepId]).toEqual([k, k])
  expect([k, noIds(repOf(f))]).toEqual([k, r[k]])
  expect([k, idsOf(f, 'open')]).toEqual([k, ids[k]])
  expect([k, batches.length - before]).toEqual([k, 1])
}

/** What a reader of `title`, of the texts of `open` and of `openCount` read, at each of its runs. */
function reading(f: any): any[] {
  const seen: any[] = []
  onRep(f, () => {
    seen.push({ title: f.representation.title, texts: textsOf(f.representation.open), count: f.representation.openCount })
  })
  return seen
}
const shownBy = (r: any): any => ({ title: r.title, texts: r.open.map((t: any) => t.text), count: r.openCount })

describe('a view shows the state visited', () => {
  it('TV-T1 [TV1, TV3] back: rewindTo(k) from 4 down to 0 shows the rows and ids of step k, one batch per call', async () => {
    const { f, errors, r, ids } = await fiveSteps()
    const batches = batchesOf(f.representationContainer)
    for (let k = 4; k >= 0; k--) visits(f, batches, k, r, ids)
    expect(errors).toEqual([])
  })

  it('TV-T2 [TV1, TV3] forward: fastForward(k) from 1 to 5 the same, attached at 5; step 4 visited a second and a third time', async () => {
    const { f, errors, r, ids } = await fiveSteps()
    f.rewindTo(0)
    const batches = batchesOf(f.representationContainer)
    for (let k = 1; k <= 5; k++) visits(f, batches, k, r, ids)
    expect(f.detached).toBe(false)
    visits(f, batches, 4, r, ids)
    f.rewindTo(0)
    visits(f, batches, 4, r, ids)
    expect(errors).toEqual([])
  })

  it('TV-T3 [TV3] a long way: rewindTo(0) from 5 is one batch and one wake of a reader of the views, and fastForward() the same', async () => {
    const { f, errors, r } = await fiveSteps()
    const batches = batchesOf(f.representationContainer)
    const seen = reading(f)
    expect(seen).toHaveLength(1)

    f.rewindTo(0)
    expect(batches).toHaveLength(1)
    expect(seen).toHaveLength(2)
    expect(seen[1]).toEqual(shownBy(r[0]))

    f.fastForward()
    expect(batches).toHaveLength(2)
    expect(seen).toHaveLength(3)
    expect(seen[2]).toEqual(shownBy(r[5]))
    expect(errors).toEqual([])
  })

  it('TV-T4 [TV2] a visit is followed by its changes: the functions run for the items the navigation batch names, no other', async () => {
    const runs = newRuns()
    const { f, errors } = timed(standard(runs))
    await f.actions.setTitle('t')
    await f.actions.setText(1, 'B')
    await f.actions.toggle(2)
    const batches = batchesOf(f.representationContainer)

    clear(runs)
    f.rewindTo(2)
    expect(runs).toEqual({ where: ['c'], map: ['c'], count: ['c'] })
    clear(runs)
    f.rewindTo(1)
    expect(runs).toEqual({ where: ['b'], map: ['b'], count: ['b'] })
    clear(runs)
    const before = batches.length
    f.rewindTo(0)
    expect(runs).toEqual({ where: [], map: [], count: [] })
    expect(batches.length - before).toBe(1)
    clear(runs)
    f.fastForward()
    expect(sorted(runs.where)).toEqual(['B', 'c'])
    expect(sorted(runs.count)).toEqual(['B', 'c'])
    expect(runs.map).toEqual(['B'])
    expect(errors).toEqual([])
  })

  it('TV-T5 [TV4] identity: a row that lives through the walk is the same object; a row that left and comes back is another under its id', async () => {
    const { f, errors } = await fiveSteps()
    const rowOf = (text: string): any => rowsOf(f.representation.open).find((r: any) => r.text === text)
    const rc = rowOf('c')
    const rd = rowOf('d')
    const idD = f.idOf(rd)
    const reader = onRep(f, () => { void rc.text })

    f.rewindTo(3)
    is(rowOf('c'), rc)
    expect(isAlive(rd)).toBe(false)
    f.rewindTo(0)
    is(rowOf('c'), rc)
    f.fastForward()
    is(rowOf('c'), rc)
    const back = rowOf('d')
    expect(f.idOf(back)).toBe(idD)
    isnt(back, rd)
    expect(reader.runs()).toBe(1)
    expect(errors).toEqual([])
  })

  it('TV-T6 [TV3, TV26; TL28] steps that cancel each other: one batch of the model\'s container, none of the representation\'s, no function of a view, the rows the same objects', async () => {
    const runs = newRuns()
    const { f, errors } = timed(standard(runs))
    await f.actions.toggle(0)
    await f.actions.toggle(0)
    const rows = rowsOf(f.representation.open)
    const model = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    clear(runs)
    f.rewindTo(0)
    expect(f.stepId).toBe(0)
    expect(model).toHaveLength(1)
    expect(shown).toHaveLength(0)
    expect(runs).toEqual({ where: [], map: [], count: [] })
    const after = rowsOf(f.representation.open)
    expect(after).toHaveLength(rows.length)
    expect(after.every((r, i) => r === rows[i])).toBe(true)
    expect(errors).toEqual([])
  })

  it('TV-T7 [TV3; AP8] an id removed and added again: two navigation steps, one landing and one wake, back and forward', async () => {
    const { f, errors } = timed(standard(), {}, putTodo)
    const idA = f.idOf(f.model.todos.at(0))
    const r: any[] = [noIds(repOf(f))]
    await f.actions.removeTodo(0)
    r.push(noIds(repOf(f)))
    await f.actions.all({ type: 'putTodo', payload: { $id: idA, text: 'a2', done: false, due: 9 } })
    r.push(noIds(repOf(f)))
    const model = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    const reader = onRep(f, () => { void textsOf(f.representation.open) })

    f.rewindTo(0)
    expect(model).toHaveLength(2)
    expect(shown).toHaveLength(1)
    expect(reader.runs()).toBe(2)
    expect(noIds(repOf(f))).toEqual(r[0])

    f.fastForward()
    expect(model).toHaveLength(4)
    expect(shown).toHaveLength(2)
    expect(reader.runs()).toBe(3)
    expect(noIds(repOf(f))).toEqual(r[2])

    // the row that comes back has the id of its item
    const row = rowId('open', idA)
    f.rewindTo(0)
    expect(idsOf(f, 'open')[0]).toBe(row)
    f.fastForward()
    const ids = idsOf(f, 'open')
    expect(ids[ids.length - 1]).toBe(row)
    f.rewindTo(1)
    expect(idsOf(f, 'open')).not.toContain(row)
    expect(errors).toEqual([])
  })

  it('TV-T8 [TV1; VW5] a view with `with`: at each step visited it equals its twin written with arrays', async () => {
    const views = timed(withViews)
    const arrays = timed(withArrays)
    for (const t of [views, arrays]) {
      await t.f.actions.movePlayer(60, 0)
      await t.f.actions.moveUnit(0, 70, 0)
      await t.f.actions.movePlayer(0, 0)
    }
    for (const k of [2, 1, 0, 1, 2, 3]) {
      go(views.f, k)
      go(arrays.f, k)
      expect([k, noIds(repOf(views.f)).near]).toEqual([k, noIds(repOf(arrays.f)).near])
    }
    expect(views.errors).toEqual([])
    expect(arrays.errors).toEqual([])
  })

  it('TV-T9 [TV6, TV7; VW9, 2] a bound transformation on a step visited twice: PROJECTION_VIEWS_CHANGED at each visit, the representation whole', async () => {
    const { f, errors } = timed(standard(), {}, x =>
      x.setRepresentation('EDITING', ({ data }: any) => ({ title: data.title })))
    const r0 = noIds(repOf(f))
    await f.actions.setMode('edit')
    expect(errors).toHaveLength(1)
    expectError(errors[0], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    await f.actions.setMode('play')
    await f.actions.toggle(0)
    const r3 = noIds(repOf(f))
    const batches = batchesOf(f.representationContainer)

    f.rewindTo(1)
    expect(f.stepId).toBe(1)
    expect(f.detached).toBe(true)
    expect(errors).toHaveLength(2)
    expectError(errors[1], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(noIds(repOf(f))).toEqual(r3)
    expect(batches).toHaveLength(0)

    f.rewindTo(0)
    expect(noIds(repOf(f))).toEqual(r0)
    expect(batches).toHaveLength(1)

    f.fastForward(1)
    expect(errors).toHaveLength(3)
    expectError(errors[2], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(noIds(repOf(f))).toEqual(r0)

    f.fastForward()
    expect(noIds(repOf(f))).toEqual(r3)
    expect(errors).toHaveLength(3)
  })

  it('TV-T10 [TV3] a call that is refused, and the call on the step it stands on, run nothing', async () => {
    const inner = standard()
    let transformed = 0
    const { f, errors } = timed((args: any) => { transformed++; return inner(args) })
    await f.actions.setText(1, 'B')
    await f.actions.toggle(0)
    await f.actions.setDue(2, 0)
    await f.actions.addTodo('d', 2)
    await f.actions.removeTodo(1)
    const batches = batchesOf(f.representationContainer)
    const ran = transformed

    expect(unmoved(f, () => f.rewindTo(9))?.code).toBe('INVALID_VALUE')
    expect(unmoved(f, () => f.fastForward(9))?.code).toBe('OUT_OF_BUFFER')
    // the step the instance stands on: no refusal, nothing happens (TL11, 7)
    expect(unmoved(f, () => f.rewindTo(5))).toBeUndefined()
    expect(transformed).toBe(ran)
    expect(batches).toHaveLength(0)
    expect(errors).toEqual([])
  })

  it('TV-T11 [TV14; K1 c), d)] the history has its five reads, `at` and `trim`; no batch of the representation carries `inverse`, every batch of the model does', async () => {
    const { f, errors } = timed(standard())
    const model = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    await f.actions.setText(1, 'B')
    await f.actions.toggle(0)
    await f.actions.setDue(2, 0)
    await f.actions.addTodo('d', 2)
    await f.actions.removeTodo(1)
    f.rewindTo(0)
    f.fastForward()
    // CONTRACT-QUESTION: the contract does not say whether `at` and `trim` are own keys of `history`; either way passes here
    const reads = Object.keys(f.history).filter(name => name !== 'at' && name !== 'trim')
    expect(sorted(reads)).toEqual(['lastStepBatch', 'length', 'oldest', 'size', 'tip'])
    expect([typeof f.history.at, typeof f.history.trim]).toEqual(['function', 'function'])
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.filter(b => b.inverse !== undefined)).toHaveLength(0)
    expect(model.length).toBeGreaterThan(0)
    expect(model.every(b => Array.isArray(b.inverse))).toBe(true)
    expect(errors).toEqual([])
  })
})

/** `removeTodo(0)`, the todo put back under its id, `setTitle('x')`; the transformation counted, the model batches kept. */
async function removedAndPutBack(): Promise<any> {
  const runs = newRuns()
  const inner = standard(runs)
  const transformed = { n: 0 }
  const { f, errors } = timed((args: any) => { transformed.n++; return inner(args) }, {}, putTodo)
  const kept = batchesOf(f.container)
  const idA = f.idOf(f.model.todos.at(0))
  const r: any[] = [noIds(repOf(f))]
  const acts: Array<() => Promise<void>> = [
    () => f.actions.removeTodo(0),
    () => f.actions.all({ type: 'putTodo', payload: { $id: idA, text: 'a2', done: false, due: 9 } }),
    () => f.actions.setTitle('x'),
  ]
  for (const act of acts) {
    await act()
    r.push(noIds(repOf(f)))
  }
  return { f, errors, runs, transformed, kept, r }
}

describe('a walk that fails, with views', () => {
  it('TV-T39 [TV3; TL10] (a) refused after a cut: put back on the step it left, nothing of the views runs, no batch', async () => {
    const { f, errors, runs, transformed, kept, r } = await removedAndPutBack()
    kept[0].inverse.push(nope())
    clear(runs)
    const before = repOf(f)
    const batch = f.container.batchId
    const shown = batchesOf(f.representationContainer)
    const ran = transformed.n

    expect(code(() => f.rewindTo(0))).toBe('BAD_PATCH')
    expect(f.stepId).toBe(3)
    expect(f.detached).toBe(false)
    expect(f.container.batchId).toBe(batch + 2)
    expect(shown).toHaveLength(0)
    expect(transformed.n).toBe(ran)
    expect(runs).toEqual({ where: [], map: [], count: [] })
    expect(repOf(f)).toEqual(before)
    expect(errors).toEqual([])

    kept[0].inverse.pop()
    f.rewindTo(0)
    expect(noIds(repOf(f))).toEqual(r[0])
    expect(shown).toHaveLength(1)
    f.fastForward()
    expect(noIds(repOf(f))).toEqual(r[3])
    expect(errors).toEqual([])
  })

  it('TV-T39 [TV3; TL10] (b) the walk back fails too: its error is told, the views show the step the model stands on', async () => {
    const { f, errors, kept, r } = await removedAndPutBack()
    kept[0].inverse.push(nope())
    kept[1].patches.push(nope())
    const shown = batchesOf(f.representationContainer)

    expect(code(() => f.rewindTo(0))).toBe('BAD_PATCH')
    expect(errors.map((e: any) => e.code)).toEqual(['BAD_PATCH'])
    expect(f.stepId).toBe(1)
    expect(f.detached).toBe(true)
    expect(noIds(repOf(f))).toEqual(r[1])
    expect(shown).toHaveLength(1)
  })
})

describe('history off, with views', () => {
  it('TV-T40 [TV15; TL2] the calls of the history are refused, a step lands as with no history and carries no inverse', async () => {
    const { f, errors } = timed(standard(), { history: false })
    expect(f.history).toBeUndefined()
    expect(f.detached).toBe(false)
    expect(code(() => f.rewindTo(0))).toBe('HISTORY_DISABLED')
    expect(code(() => f.fastForward())).toBe('HISTORY_DISABLED')
    const model = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)
    await f.actions.toggle(0)
    expect(textsOf(f.representation.open)).toEqual(['b', 'c'])
    expect(shown).toHaveLength(1)
    expect(model).toHaveLength(1)
    expect(model[0].inverse).toBeUndefined()
    expect(errors).toEqual([])
  })
})
