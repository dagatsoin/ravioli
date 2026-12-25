/**
 * Type test 21 of docs/design/R7-STEP-CHANGES.md: the declarations of the ES module, `dist/ravioli-next.d.ts` (path in
 * ./tsconfig.json), checked with `tsc --noEmit -p test/types-standalone` after `yarn build:esm`. The assertions of test/types-dist,
 * with Crafter taken from the `crafter` export only, plus `stepChanges`. `skipLibCheck` is off: the declarations must be sound.
 */
import {
  crafter, createContainer, isRefusal, list, model, num, refuse, str,
  RavioliCode, ReasonCode,
} from '@warfog/ravioli-next/standalone'
import type {
  Factory, RavioliInstance, Proposal, ProposalOutcome, UndoneOutcome, Reason, ReadContainer, Refusal,
} from '@warfog/ravioli-next/standalone'

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false
type Expect<T extends true> = T

const Player = model('Player', { gold: num, inventory: list(str) })

const factory = createContainer(Player)
  .addAcceptor('payTax', {
    condition: (m, { rate }: { rate: number }) => m.gold >= rate || refuse('too poor'),
    mutator: (m, { rate }: { rate: number }) => { m.gold -= rate },
  })
  .addControlState('BROKE', ({ data }) => data.gold <= 0)

export const records: ProposalOutcome<unknown>[] = []
export const instance = factory.create({ gold: 10, inventory: [] }, { journal: (record) => { records.push(record) } })

// the instance is the declared type, and carries the read side
export type InstanceIsRavioliInstance = Expect<Equal<typeof instance extends RavioliInstance<any, any, any, any, any> ? true : false, true>>
export type FactoryType = Factory<any, any, any, any, any>

// getSnapshot on the instance and on the model node
export const snapshot = instance.container.getSnapshot()
export const goldIsNumber: number = snapshot.gold
export const nodeSnapshot = crafter.getSnapshot(instance.model)

// the journal record types are named and usable
export const outcome: ProposalOutcome<unknown> | undefined = instance.lastProposal
export type UndoneIsOutcome = UndoneOutcome<unknown>
export type ProposalIsNamed = Proposal<unknown>
export type ReasonHasCode = Expect<Equal<Reason['code'] extends string ? true : false, true>>

// refuse and isRefusal
export const refused: Refusal = refuse('no')
export const isIt: boolean = isRefusal(refused)

// the codes are enums of the package
export const code: string = ReasonCode.stepLocked
export const ravioliCode: string = RavioliCode.reactionsDidNotSettle

// the read container is exported
export type Read = ReadContainer<typeof Player>

// the reading of a step, on the container
export type StepReading = Expect<Equal<ReturnType<Read['stepChanges']>, crafter.StepChanges | undefined>>
export const reading: crafter.StepChanges | undefined = instance.container.stepChanges()
export const transaction: object | undefined = reading?.transaction
export const kind: crafter.StepKind | undefined = reading?.slots[0]?.kind
export const slots: crafter.StepSlot[] | undefined = reading?.slots
export const lists: crafter.StepList[] | undefined = reading?.lists
export const maps: crafter.StepMap[] | undefined = reading?.maps
export const sets: crafter.StepSet[] | undefined = reading?.sets
export const node: boolean = crafter.isNode(instance.model)

// a wrong member is an error, so the declarations are typed, not `any`
// @ts-expect-error `gold` is a number
export const badGold: string = snapshot.gold
// @ts-expect-error no such control state
export const noState = instance.restore({ data: { gold: 1, inventory: [] }, controlStates: ['NOPE'] })
// @ts-expect-error outside a step there is no reading: `undefined` must be handled
export const unhandled: object = instance.container.stepChanges().transaction
