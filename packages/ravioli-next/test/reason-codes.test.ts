/**
 * R2, the reason codes (parity row 44). Oracle: 1.9 `lib/api/rejection.ts` (`ReasonCode`, 9 codes) and the codes the 1.9 specs read.
 *
 * Decision: [N26] the codes Ravioli gives in R2 are UNKNOWN_ACCEPTOR and CONDITION_FAILED (as 1.9), MUTATOR_REFUSED,
 * TRANSACTION_REFUSED, MALFORMED_ITEM (new). UNAUTHORIZED (row 33) is kept as 1.9. The others of the 1.9 table (STALE_PROPOSAL,
 * STEP_LOCKED, REACTION_THREW, STEP_NOT_UNDONE, REACTIONS_DID_NOT_SETTLE, PRECEDING_STEP_UNDONE) belong to the queue and the
 * reactions: lots R3 and R4. OPEN: the contract does not export `ReasonCode` nor name its keys; the 1.9 camelCase keys are kept
 * and the three new ones follow them (`mutatorRefused`, `transactionRefused`, `malformedItem`). D13 may rename them later.
 * The tests read `ReasonCode` at run time (step-rig.ts), so a missing export fails here only.
 */
import * as ravioli from '../src'
import { ReasonCode, refuse } from './step-rig'
import { player } from './rig'

describe('[row 44] ReasonCode', () => {
  it('[row 44] the codes of 1.9 that R2 keeps have their 1.9 value', () => {
    expect(ReasonCode.conditionFailed).toBe('CONDITION_FAILED')
    expect(ReasonCode.unknownAcceptor).toBe('UNKNOWN_ACCEPTOR')
    expect(ReasonCode.unauthorized).toBe('UNAUTHORIZED')
  })

  it('[row 44][N26] the codes of the nesting rule', () => {
    expect(ReasonCode.mutatorRefused).toBe('MUTATOR_REFUSED')
    expect(ReasonCode.transactionRefused).toBe('TRANSACTION_REFUSED')
    expect(ReasonCode.malformedItem).toBe('MALFORMED_ITEM')
  })

  it('[row 44] the table is a frozen plain object, and a code never reuses a value', () => {
    expect(Object.isFrozen(ReasonCode)).toBe(true)
    const values = Object.values(ReasonCode)
    expect(new Set(values).size).toBe(values.length)
    for (const v of values) expect(v).toMatch(/^[A-Z][A-Z_]+$/)
  })

  it('[row 44] the codes in the outcomes are the codes of the table', () => {
    const r = player({ gold: 100, capacity: 5, inventory: [] })
    r.present({ type: 'cond', payload: { result: false } }, { type: 'ghost' }, 5 as any)
    expect(r.outcome().rejected.map((x: any) => x.reason.code)).toEqual([
      ReasonCode.conditionFailed, ReasonCode.unknownAcceptor, ReasonCode.malformedItem,
    ])
    const m = player({ gold: 100, capacity: 5, inventory: [] })
    m.present({ type: 'mut', payload: { result: refuse() } })
    expect(m.outcome().rejected[0].reason.code).toBe(ReasonCode.mutatorRefused)
    const g = player({ gold: 30, capacity: 5, inventory: [] })
    g.actions.buyTaxedAtomic('sword', 50)
    expect(g.outcome().rejected.map((x: any) => x.reason.code)).toContain(ReasonCode.transactionRefused)
  })

  it.todo('[row 44] STALE_PROPOSAL, STEP_LOCKED - lot R3 (queue, lock)')
  it('[row 44][R4] the codes of the undo of a step keep their 1.9 value (the tests of their use are in undo-step.test.ts)', () => {
    expect(ReasonCode.precedingStepUndone).toBe('PRECEDING_STEP_UNDONE')
    expect(ReasonCode.stepNotUndone).toBe('STEP_NOT_UNDONE')
    expect(ReasonCode.reactionsDidNotSettle).toBe('REACTIONS_DID_NOT_SETTLE')
    expect(ReasonCode.reactionThrew).toBeUndefined() // S17: a reaction that throws is an error, not a code
  })

  it('29. [2.0.0-alpha.2][A2-F4][A2-P6] ReasonCode.notSerialisable is "NOT_SERIALISABLE" and RavioliCode.containerReadOnly is "CONTAINER_READ_ONLY"; the table stays frozen, with no value twice', () => {
    expect(ReasonCode.notSerialisable).toBe('NOT_SERIALISABLE')
    const { RavioliCode } = ravioli as any
    expect(RavioliCode.containerReadOnly).toBe('CONTAINER_READ_ONLY')
    expect(Object.isFrozen(RavioliCode)).toBe(true)
    expect(Object.isFrozen(ReasonCode)).toBe(true)
    const values = Object.values(ReasonCode)
    expect(new Set(values).size).toBe(values.length)
    const own = Object.values(RavioliCode)
    expect(new Set(own).size).toBe(own.length)
  })
})
