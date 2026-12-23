/**
 * Trial `checkProposals` (spec/RAVIOLI-NEXT.md, "Trial: the check of plain data as an option", CP1 to CP7; tests 1 to 8 of CP7).
 * Written before the code: red until `create(input, { checkProposals })` and `instance.checksProposals` exist.
 */
import { build, createContainer } from './queue-rig'
import { quiet } from './r5-rig'
import { all, Player } from './rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const START = { gold: 0, capacity: 1, inventory: [] as string[] }

interface Probe { mutator: number }

function sink(options: any = {}): { f: any; probe: Probe } {
  const probe: Probe = { mutator: 0 }
  const run = build(
    createContainer(Player)
      .addAcceptor('sink', { mutator: (m: any) => { probe.mutator++; m.gold += 1 } })
      .addActions({ raw: (...items: any[]) => items }),
    START,
    options,
  )
  return { f: run.f, probe }
}

class Point { constructor(public x = 1) {} }

const BAD: Array<{ name: string; make(): unknown; at: Array<string | number>; found: string }> = [
  { name: 'a Date', make: () => new Date(0), at: ['payload'], found: 'Date' },
  { name: 'a function', make: () => () => 1, at: ['payload'], found: 'function' },
  { name: 'an instance of a class', make: () => new Point(), at: ['payload'], found: 'Point' },
  { name: 'a cycle', make: () => { const o: any = { a: 1 }; o.self = o; return o }, at: ['payload', 'self'], found: 'cycle' },
]

describe('[CP1][CP2][CP3] the check of plain data is an option of create', () => {
  // 1
  it('1. default is off: a Date, a function, a class instance and a cycle are accepted and their acceptor runs; checksProposals is false', () => {
    for (const bad of BAD) {
      const { f, probe } = sink()
      expect(f.checksProposals).toBe(false)
      f.actions.raw({ type: 'sink', payload: bad.make() })
      expect([bad.name, f.lastProposal.status, f.lastProposal.rejected.length]).toEqual([bad.name, 'stepped', 0])
      expect([bad.name, probe.mutator]).toEqual([bad.name, 1])
    }
  })

  // 2
  it('2. true: the same four are refused NOT_SERIALISABLE with meta.at and meta.found, the acceptor not run; checksProposals is true', () => {
    for (const bad of BAD) {
      const { f, probe } = sink({ checkProposals: true })
      expect(f.checksProposals).toBe(true)
      f.actions.raw({ type: 'sink', payload: bad.make() })
      const o = f.lastProposal
      expect([bad.name, o.status]).toEqual([bad.name, 'rejected'])
      expect([bad.name, o.rejected[0].reason.code]).toEqual([bad.name, 'NOT_SERIALISABLE'])
      expect([bad.name, o.rejected[0].reason.meta]).toEqual([bad.name, { at: bad.at, found: bad.found }])
      expect([bad.name, probe.mutator]).toEqual([bad.name, 0])
    }
  })

  // 3
  it('3. false explicit behaves as the default', () => {
    for (const bad of BAD) {
      const { f, probe } = sink({ checkProposals: false })
      expect(f.checksProposals).toBe(false)
      f.actions.raw({ type: 'sink', payload: bad.make() })
      expect([bad.name, f.lastProposal.status, probe.mutator]).toEqual([bad.name, 'stepped', 1])
    }
  })

  // 4
  it('4. a value other than true, false or absent throws INVALID_VALUE at create', () => {
    for (const value of ['yes', 1, 0, null, {}]) {
      let thrown: any
      try { sink({ checkProposals: value }) } catch (e) { thrown = e }
      expect([String(value), thrown?.code]).toEqual([String(value), 'INVALID_VALUE'])
    }
    expect(() => sink({ checkProposals: undefined })).not.toThrow()
  })

  // 5
  it('5. the setting survives restore and reset', () => {
    for (const setting of [true, false]) {
      const { f } = sink({ checkProposals: setting })
      f.actions.raw({ type: 'sink' })
      f.restore({ data: START, controlStates: [] })
      expect([setting, f.checksProposals]).toEqual([setting, setting])
      f.reset(START)
      expect([setting, f.checksProposals]).toEqual([setting, setting])
      f.actions.raw({ type: 'sink', payload: new Date(0) })
      expect([setting, f.lastProposal.status]).toEqual([setting, setting ? 'rejected' : 'stepped'])
    }
  })

  // 6
  it('6. off: the walk is never called, and a payload is never read beyond what the acceptor asks (no typeof test adds a call)', () => {
    const plainData = require('../src/plain-data')
    const spy = jest.spyOn(plainData, 'plainFault')
    const { f } = sink()
    let reads = 0
    const trap = { get boom() { reads++; throw new Error('read') } }
    for (const payload of [undefined, null, true, 'text', 5, { a: 1 }, [1, 2], trap, new Date(0)]) {
      f.actions.raw({ type: 'sink', payload })
    }
    f.actions.raw(all({ type: 'sink', payload: { a: 1 } }, { type: 'sink', payload: trap }))
    expect(spy).not.toHaveBeenCalled()
    expect(reads).toBe(0)
    // control: on, the walk is called
    const on = sink({ checkProposals: true })
    on.f.actions.raw({ type: 'sink', payload: { a: 1 } })
    expect(spy).toHaveBeenCalled()
  })

  // 7
  it('7. the proposal id is the same on both settings for the same sequence of proposals', () => {
    const sequence = (setting: boolean): any[] => {
      const journal: any[] = []
      const { f } = sink({ checkProposals: setting, origin: 'z', journal: (o: any) => { journal.push(o) } })
      f.actions.raw({ type: 'sink', payload: 1 })
      f.actions.raw({ type: 'sink', payload: { a: 'b' } })
      f.actions.raw({ type: 'nope' })
      f.actions.raw(all({ type: 'sink' }, { type: 'sink', payload: null }))
      f.actions.raw({ type: 'sink', payload: [1, 2] })
      return journal.map(o => o.proposalId)
    }
    const off = sequence(false)
    const on = sequence(true)
    expect(off.length).toBeGreaterThan(0)
    expect(off.every(id => id !== undefined)).toBe(true)
    expect(on).toEqual(off)
  })

  // 8
  it('8. in a group, off: a non-plain member does not refuse the group; on: it does', () => {
    const off = sink()
    off.f.actions.raw(all({ type: 'sink', payload: 1 }, { type: 'sink', payload: new Date(0) }))
    expect([off.f.lastProposal.status, off.f.lastProposal.rejected.length, off.probe.mutator]).toEqual(['stepped', 0, 2])

    const on = sink({ checkProposals: true })
    on.f.actions.raw(all({ type: 'sink', payload: 1 }, { type: 'sink', payload: new Date(0) }))
    const o = on.f.lastProposal
    expect(o.status).toBe('rejected')
    expect(o.rejected.some((x: any) => x.reason.code === 'NOT_SERIALISABLE')).toBe(true)
    expect(on.probe.mutator).toBe(0) // the group is refused before it runs (A2-G4)
  })
})
