/**
 * Type tests of the SAM step (parity rows 1, 7, 62, 63, 67, 33, 39; oracle: the 1.9 typing of `ContainerFactory`, `ControlStatePredicate`,
 * `addExclusion(states: CONTROL_STATES[])`, `Container.controlStates / stepId / lastAttempt`, `Mutations`). Every `@ts-expect-error` has a
 * positive control just above it. Red until the package exists (rig.ts imports '../src').
 *
 * Provisional names (spec/RAVIOLI-NEXT.md does not give them): `data`, `previousControlStates`, `acceptedMutations` as the argument of a
 * predicate; `isAllowed({ controlStates })`; `instance.controlStates`, `instance.stepId`, `instance.lastProposal`.
 */
import { Equal, Expect } from './helpers'
import { createContainer, Player, ProposalOutcome } from '../rig'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

export const base = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })
  .addAcceptor('store', { mutator: (m, { item }: { item: string }) => { m.inventory.push(item) } })

// [row 7] the phantom `Mutations` carries the union of the mutations the acceptors declare (the property throws at run time)
declare const mutations: typeof base.Mutations
export type PayTaxPayload = Expect<Equal<Extract<typeof mutations, { type: 'payTax' }>['payload'], { rate: number }>>
export type StorePayload = Expect<Equal<Extract<typeof mutations, { type: 'store' }>['payload'], { item: string }>>

// [row 62] the predicate sees the model as the schema infers it, the control states declared before it, the mutations declared
export const withStates = base
  .addControlState('RICH', ({ data, previousControlStates, acceptedMutations }) => {
    type GoldIsNumber = Expect<Equal<typeof data.gold, number>>
    type PreviousAreKnown = Expect<Equal<typeof previousControlStates[number], 'RICH'>>
    const types: Array<'payTax' | 'store'> = acceptedMutations.map(m => m.type)
    return data.gold > 100 && types.length >= 0
  })
  .addControlState('WAS_RICH', { previous: 'RICH' })
  .addControlState('BROKE', { not: 'RICH' })
  .addControlState('RICH_OR_BROKE', { or: ['RICH', 'BROKE'] })
  .addControlState('ALIAS', 'WAS_RICH')

// [row 63] a tree names the control states already declared: a name nobody declared does not compile
// @ts-expect-error `NOPE` is no control state
export const unknownLeaf = base.addControlState('A', { and: ['NOPE'] })
// @ts-expect-error nor in a not
export const unknownNot = base.addControlState('A', { not: 'NOPE' })
// @ts-expect-error nor as a previous leaf
export const unknownPrevious = base.addControlState('A', { previous: 'NOPE' })

// [row 67] an exclusion names declared control states
export const excluded = withStates.addExclusion(['RICH', 'BROKE'])
// @ts-expect-error `NOPE` is no control state
export const excludedUnknown = withStates.addExclusion(['RICH', 'NOPE'])

// [row 33] the gate of an action reads the control states declared
export const gated = withStates.addActions({
  spend: {
    isAllowed: ({ controlStates }) => controlStates.includes('RICH'),
    action: (rate: number) => [{ type: 'payTax', payload: { rate } }],
  },
})
export const gatedBad = withStates.addActions({
  spend: {
    // @ts-expect-error `NOPE` is no control state
    isAllowed: ({ controlStates }) => controlStates.includes('NOPE'),
    action: (rate: number) => [{ type: 'payTax', payload: { rate } }],
  },
})

// [row 62, 64, 36, 39] what an instance shows
declare const instance: ReturnType<typeof gated.create>
export type ControlStatesAreNames = Expect<Equal<typeof instance.controlStates[number], 'RICH' | 'WAS_RICH' | 'BROKE' | 'RICH_OR_BROKE' | 'ALIAS'>>
export type StepIdIsNumber = Expect<Equal<typeof instance.stepId, number>>
export type LastProposalIsTheOutcome = Expect<Equal<NonNullable<typeof instance.lastProposal>['status'], ProposalOutcome<any>['status']>>
export type LastProposalMayBeUndefined = Expect<Equal<undefined extends typeof instance.lastProposal ? true : false, true>>

// [row 2] create takes the input of the schema
export const made = withStates.create(init)
// @ts-expect-error a number is no inventory
export const madeBad = withStates.create({ gold: 1, capacity: 1, inventory: 3 })
