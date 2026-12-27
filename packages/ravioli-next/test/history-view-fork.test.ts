/**
 * Time travel and the views, lot 2: a view shows the state forked on (spec/TIME-TRAVEL-VIEWS.md, "Lot 2: fork", TV16 to TV22;
 * tests TV-T41 to TV-T49). Written before any code of lot 2: red where `fork()` is called; TV-T47 and part (b) of TV-T48 are
 * pins. No test parses an id or compares it with a literal (TL20).
 *
 * The tags `[Daniel-1]` and `[Daniel-2]` are those of the tests of `history-fork*.test.ts`.
 */
import * as entry from '../src/views'
import { arriving, code, idsOf, noIds, settle, sorted, timed } from './history-view-rig'
import { is } from './r5-rig'
import {
  batchesOf, clear, expectError, FaultSentence, newRuns, onRep, quiet, repOf, rowId, rowsOf, Sentence, standard,
  textsOf, view, wireOf,
} from './view-rig'
import type { Runs } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const rowKey = (place: string, id: string): string => (entry as any).rowKey(place, id)

const nothing: Runs = { where: [], map: [], count: [] }

/** `standard(runs)`, its runs counted. */
function counted(runs: Runs): { transformation: (args: any) => any; n(): number } {
  const inner = standard(runs)
  let n = 0
  return { transformation: (args: any) => { n++; return inner(args) }, n: () => n }
}

/** The rows of `open` are the very objects of `rows`, in the same order. */
function sameRows(f: any, rows: any[]): void {
  const now = rowsOf(f.representation.open)
  expect(now).toHaveLength(rows.length)
  now.forEach((row, i) => is(row, rows[i]))
}

/** The five steps of history-views.test.ts; `r[k]` and `ids[k]` as there. */
async function fiveSteps(): Promise<any> {
  const runs = newRuns()
  const c = counted(runs)
  const { f, errors } = timed(c.transformation)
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
  return { f, errors, r, ids, runs, transformed: c.n }
}

describe('a view shows the state forked on', () => {
  it('TV-T41 [TV16, TV18] a fork from the past: the same rows, the same objects, nothing of the views runs; the steps after it are followed', async () => {
    const { f, errors, r, ids, runs, transformed } = await fiveSteps()
    const shown = batchesOf(f.representationContainer)
    f.rewindTo(2)
    const rows = rowsOf(f.representation.open)
    const rep = f.representation
    const reader = onRep(f, () => {
      void f.representation.title
      void textsOf(f.representation.open)
      void f.representation.openCount
    })
    clear(runs)
    const before = shown.length
    const ran = transformed()

    expect(f.fork()).toBeUndefined()
    expect([f.epoch, f.stepId, f.detached]).toEqual([1, 2, false])
    expect(noIds(repOf(f))).toEqual(r[2])
    expect(idsOf(f, 'open')).toEqual(ids[2])
    sameRows(f, rows)
    is(f.representation, rep)
    expect(shown).toHaveLength(before)
    expect(reader.runs()).toBe(1)
    expect(runs).toEqual(nothing)
    expect(transformed()).toBe(ran + 1)
    expect(errors).toEqual([])

    clear(runs)
    await f.actions.setText(1, 'Z')
    expect(runs).toEqual({ where: ['Z'], map: ['Z'], count: ['Z'] })
    expect(shown).toHaveLength(before + 1)
    f.rewindTo(2)
    expect(noIds(repOf(f))).toEqual(r[2])
    // across the fork step
    f.rewindTo(0)
    expect(noIds(repOf(f))).toEqual(r[0])
    f.fastForward()
    expect(textsOf(f.representation.open)).toEqual(['Z', 'c'])
    expect(code(() => f.fastForward(4))).toBe('OUT_OF_BUFFER')
    expect(errors).toEqual([])
  })

  it('TV-T42 [TV16] [Daniel-2] at the tip, twice: the same rows and objects, no batch, no function of a view', async () => {
    const { f, errors, r, runs } = await fiveSteps()
    const shown = batchesOf(f.representationContainer)
    const rows = rowsOf(f.representation.open)
    clear(runs)
    for (const epoch of [1, 2]) {
      f.fork()
      expect(noIds(repOf(f))).toEqual(r[5])
      sameRows(f, rows)
      expect(shown).toHaveLength(0)
      expect(runs).toEqual(nothing)
      expect(f.epoch).toBe(epoch)
    }
    expect(errors).toEqual([])
  })

  it('TV-T43 [TV16; RS11] [Daniel-1] the arrival proposes: one landing for the fork and the step', async () => {
    const runs = newRuns()
    const c = counted(runs)
    const { f, errors } = timed(c.transformation, {}, arriving('setTitle', 'r'))
    await f.actions.setText(1, 'B')
    await f.actions.toggle(0)
    await f.actions.setTitle('t')
    f.rewindTo(1)
    const rows = rowsOf(f.representation.open)
    const reader = onRep(f, () => { void f.representation.title; void textsOf(f.representation.open) })
    const shown = batchesOf(f.representationContainer)
    clear(runs)
    const ran = c.n()

    f.fork()
    await settle()
    expect([f.epoch, f.stepId]).toEqual([1, 2])
    expect(f.representation.title).toBe('r')
    expect(shown).toHaveLength(1)
    expect(reader.runs()).toBe(2)
    expect(c.n()).toBe(ran + 1)
    expect(runs).toEqual(nothing)
    sameRows(f, rows)
    expect(errors).toEqual([])
  })

  it('TV-T44 [TV16, TV17, TV7; VW15] a fork on a step whose views are refused: the fork stands, the rows of the dropped branch stay until a landing lands', async () => {
    const { f, errors } = timed(standard(), {}, x =>
      x.setRepresentation('EDITING', ({ data }: any) => ({ title: data.title })))
    const r0 = noIds(repOf(f))
    await f.actions.setMode('edit')
    expect(errors).toHaveLength(1)
    await f.actions.setMode('play')
    await f.actions.toggle(0)
    const r3 = noIds(repOf(f))
    const shown = batchesOf(f.representationContainer)
    f.rewindTo(1)
    expect(errors).toHaveLength(2)
    expect(noIds(repOf(f))).toEqual(r3)

    expect(f.fork()).toBeUndefined()
    expect([f.epoch, f.stepId, f.detached, f.history.tip]).toEqual([1, 1, false, 1])
    expect(errors).toHaveLength(3)
    expectError(errors[2], 'PROJECTION_VIEWS_CHANGED', Sentence.changed)
    expect(noIds(repOf(f))).toEqual(r3)
    expect(shown).toHaveLength(0)

    await f.actions.setMode('play')
    expect(f.stepId).toBe(2)
    expect(shown).toHaveLength(1)
    expect(noIds(repOf(f))).toEqual(r0)
    expect(errors).toHaveLength(3)
  })

  it('TV-T45 [TV16, TV7; V21, RS13] the transformation throws at the arrival of a fork: the fork stands, the representation whole', async () => {
    const inner = standard()
    let broken = false
    const { f, errors } = timed((args: any) => {
      if (broken) throw new Error('bad')
      return inner(args)
    })
    const r: any[] = [noIds(repOf(f))]
    const acts: Array<() => Promise<void>> = [
      () => f.actions.setText(1, 'B'),
      () => f.actions.toggle(0),
      () => f.actions.setTitle('t'),
    ]
    for (const act of acts) {
      await act()
      r.push(noIds(repOf(f)))
    }
    f.rewindTo(1)
    expect(noIds(repOf(f))).toEqual(r[1])
    const before = repOf(f)
    const shown = batchesOf(f.representationContainer)
    broken = true

    expect(f.fork()).toBeUndefined()
    expect([f.epoch, f.stepId, f.detached]).toEqual([1, 1, false])
    expect(errors).toHaveLength(1)
    expect(repOf(f)).toEqual(before)
    expect(shown).toHaveLength(0)

    broken = false
    await f.actions.setTitle('n')
    expect(shown).toHaveLength(1)
    expect(f.representation.title).toBe('n')
    expect(textsOf(f.representation.open)).toEqual(r[1].open.map((t: any) => t.text))
    expect(errors).toHaveLength(1)
  })

  it('TV-T46 [TV16, TV7; VW11] a view that faulted at the visit faults again at the fork, told once more', async () => {
    const { f, errors } = timed(({ data }: any) => ({
      title: data.title,
      open: view(data.todos).map((t: any) => { if (t.text === 'boom') throw new Error('boom'); return { text: t.text } }),
    }))
    await f.actions.setText(0, 'boom')
    expect(errors).toHaveLength(1)
    await f.actions.setText(0, 'ok')
    const before = repOf(f)
    const shown = batchesOf(f.representationContainer)
    f.rewindTo(1)
    expect(errors).toHaveLength(2)
    expect(repOf(f)).toEqual(before)

    expect(f.fork()).toBeUndefined()
    expect([f.epoch, f.stepId, f.detached]).toEqual([1, 1, false])
    expect(errors).toHaveLength(3)
    expectError(errors[2], 'PROJECTION_FUNCTION_THREW', FaultSentence.PROJECTION_FUNCTION_THREW)
    expect(repOf(f)).toEqual(before)
    expect(shown).toHaveLength(0)

    await f.actions.setText(0, 'fine')
    expect(shown).toHaveLength(1)
    expect(textsOf(f.representation.open)).toEqual(['fine', 'b', 'c'])
    expect(errors).toHaveLength(3)
  })

  it.each([false, true])('TV-T47 [TV18; DV24, FD6] a restore and a reset are followed by their changes, history %s', async history => {
    const runs = newRuns()
    const { f, errors } = timed(standard(runs), { history })
    const start = wireOf(f)
    await f.actions.setText(1, 'B')
    await f.actions.toggle(0)
    const rowOfC = (): any => rowsOf(f.representation.open).find((row: any) => row.text === 'c')
    const kept = rowOfC()
    const shown = batchesOf(f.representationContainer)
    clear(runs)

    f.restore(start)
    expect(textsOf(f.representation.open)).toEqual(['a', 'b', 'c'])
    // the two items that differ; `c` did not run
    expect(sorted(runs.where)).toEqual(['a', 'b'])
    expect(sorted(runs.map)).toEqual(['a', 'b'])
    expect(sorted(runs.count)).toEqual(['a', 'b'])
    is(rowOfC(), kept)
    expect(shown).toHaveLength(1)
    expect(errors).toEqual([])

    clear(runs)
    // a reset that changes nothing
    f.reset(start.data)
    expect(runs).toEqual(nothing)
    expect(shown).toHaveLength(1)
    expect(f.epoch).toBe(2)

    clear(runs)
    await f.actions.setText(2, 'C')
    expect(runs).toEqual({ where: ['C'], map: ['C'], count: ['C'] })
    expect(errors).toEqual([])
  })

  it('TV-T48 [TV19; EP19] (a) after a fork from the past a new row never takes the id of the row of the branch left', async () => {
    const { f, errors } = timed(standard())
    await f.actions.addTodo('d', 4)
    const idD = f.idOf(f.model.todos.at(3))
    await f.actions.setTitle('t')
    f.rewindTo(0)
    f.fork()
    await f.actions.addTodo('e', 4)
    const idE = f.idOf(f.model.todos.at(3))
    expect(idE).not.toBe(idD)
    const ids = idsOf(f, 'open')
    expect(ids).toContain(rowId('open', idE))
    expect(ids).not.toContain(rowId('open', idD))
    const row = f.representation.open.getById(rowId('open', idE))
    expect(row.text).toBe('e')
    expect(rowKey('open', f.idOf(row))).toBe(idE)

    f.rewindTo(0)
    f.fastForward()
    expect(idsOf(f, 'open')).toEqual(ids)
    expect(errors).toEqual([])
  })

  it('TV-T48 [TV19; EP19] (b) history off: after a restore of the state as it is, a new row has an id of its own', async () => {
    const { f, errors, journal } = timed(standard(), { history: false })
    await f.actions.addTodo('d', 4)
    const idD = f.idOf(f.model.todos.at(3))
    f.restore(wireOf(f))
    await f.actions.addTodo('e', 5)
    expect(journal[journal.length - 1].status).toBe('stepped')
    const idE = f.idOf(f.model.todos.at(4))
    expect(idE).not.toBe(idD)
    const ids = idsOf(f, 'open')
    expect(ids).toHaveLength(5)
    expect(new Set(ids).size).toBe(5)
    expect(ids).toContain(rowId('open', idD))
    expect(ids).toContain(rowId('open', idE))
    expect(errors).toEqual([])
  })

  it('TV-T49 [TV22; TL2] history off, with views: fork() is HISTORY_DISABLED and nothing moves', async () => {
    const { f, errors } = timed(standard(), { history: false })
    await f.actions.toggle(0)
    const read = (): any => [textsOf(f.representation.open), f.stepId, f.epoch, f.container.batchId]
    const before = read()
    const model = batchesOf(f.container)
    const shown = batchesOf(f.representationContainer)

    expect(code(() => f.fork())).toBe('HISTORY_DISABLED')
    expect(read()).toEqual(before)
    expect(model).toHaveLength(0)
    expect(shown).toHaveLength(0)
    expect(errors).toEqual([])
  })
})
