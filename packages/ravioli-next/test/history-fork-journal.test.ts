/**
 * Time travel, lot 2: the epoch beside a journal line (spec/TIME-TRAVEL.md, TL22; test F36). Written before the code: red until
 * `fork` exists. The instance is made by `factory.create` directly, so that its `journal` can read `instance.epoch`.
 */
import { start } from './awaited-rig'
import type { Write } from './awaited-rig'
import { boardBase, boardInput, deferred, nowOf, quiet, settle } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const down = new Error('the database is down')

/** An instance with the history on whose journal keeps `[status, step, epoch]` and the records. */
function traced(factory: any): { inst: any; lines: any[]; records: any[] } {
  const lines: any[] = []
  const records: any[] = []
  let inst: any
  inst = factory.create(boardInput(), {
    history: true,
    journal: (record: any) => {
      records.push(record)
      lines.push([record.status, record.step, inst === undefined ? 0 : inst.epoch])
    },
  })
  return { inst, lines, records }
}

describe('the journal across a fork', () => {
  it('F36 [TL22] when the journal is given a record, instance.epoch is the epoch of that record; one line is apart', async () => {
    const { inst, lines, records } = traced(boardBase())
    await inst.actions.setCount(1)
    await inst.actions.setCount(2)
    await inst.actions.setCount(3)
    inst.rewindTo(1)
    inst.fork()
    await inst.actions.setCount(9)
    await inst.actions.never()
    inst.restore(nowOf(inst))
    await inst.actions.setCount(4)
    expect(lines).toEqual([
      ['stepped', 1, 0], ['stepped', 2, 0], ['stepped', 3, 0],
      ['stepped', 2, 1], ['rejected', 2, 1], ['stepped', 1, 2],
    ])
    for (const record of records) expect('epoch' in record).toBe(false)

    // the undone line of a held step after a fork
    const writes: Write[] = []
    const seen: Array<[string, number]> = []
    let hero: any
    const run = start(writes, {}, { history: true, onError: () => undefined, journal: (r: any) => { seen.push([r.status, hero.epoch]) } })
    hero = run.f
    for (const hp of [9, 8]) {
      const p = hero.actions.setHP(hp)
      await settle()
      writes[writes.length - 1].done()
      await p
    }
    hero.rewindTo(1)
    hero.fork()
    writes[writes.length - 1].done()
    await settle()
    void hero.actions.setHP(5)
    await settle()
    writes[writes.length - 1].fail(down)
    await settle()
    expect(seen[seen.length - 1]).toEqual(['undone', 1])

    // a proposal in flight across the fork
    const gate = deferred()
    const flight = traced(boardBase().addActions({
      plain: { isAsync: true, action: async () => { await gate.promise; return [{ type: 'setNote', payload: 'plain' }] } },
    }))
    await flight.inst.actions.setCount(1)
    await flight.inst.actions.setCount(2)
    await flight.inst.actions.setCount(3)
    const p = flight.inst.actions.plain()
    flight.inst.rewindTo(1)
    flight.inst.fork()
    gate.resolve()
    await p
    expect(flight.lines[flight.lines.length - 1]).toEqual(['stepped', 2, 1])

    // the line apart: a call discarded STEP_LOCKED inside the landing of a reset
    let armed = false
    let apart: any
    apart = traced(boardBase().addControlState('CALLER', () => {
      if (armed) { armed = false; void apart.inst.actions.setNote('x') }
      return false
    }))
    await apart.inst.actions.setCount(1)
    await apart.inst.actions.setCount(2)
    const before = apart.lines.length
    armed = true
    apart.inst.reset(boardInput())
    expect(apart.lines).toHaveLength(before + 1)
    expect(apart.lines[before]).toEqual(['discarded', 2, 1])
    expect(apart.records[before].reason.code).toBe('STEP_LOCKED')
  })
})
