/**
 * Type test of the BUILT declarations of ravioli-next (the vendored tsc build: `.d.ts` next to the `.js`). It imports the public API
 * from `dist/` (paths in ./tsconfig.json), never from `src/`, and is compiled with `tsc --noEmit -p test/types-dist` after
 * `yarn build:declarations`. Red while `dist/index.d.ts` does not exist; green when the build emits the declarations of `next/`.
 * `skipLibCheck` is off: the declarations themselves must be sound.
 */
import {
  createContainer, isRefusal, list, model, num, refuse, str,
  RavioliCode, ReasonCode,
} from '@warfog/ravioli-next'
import type {
  Factory, RavioliInstance, Proposal, ProposalOutcome, UndoneOutcome, Reason, ReadContainer, Refusal,
} from '@warfog/ravioli-next'
import { view } from '@warfog/ravioli-next/views'
import { getSnapshot } from '@warfog/crafter'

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
export const nodeSnapshot = getSnapshot(instance.model)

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

// VE-T14 (spec/VIEWS-ENTRY.md): `view` is typed from the views entry
const Team = model('Team', { players: list(Player) })
declare const teamInput: { players: { gold: number; inventory: string[] }[] }
const shown = createContainer(Team)
  .setRepresentation(({ data }) => ({ size: view(data.players).count() }))
  .create(teamInput).representation
export const size: number = shown.size
// @ts-expect-error a count is a number
export const badSize: string = shown.size

// a wrong member is an error, so the declarations are typed, not `any`
// @ts-expect-error `gold` is a number
export const badGold: string = snapshot.gold
// @ts-expect-error no such control state
export const noState = instance.restore({ data: { gold: 1, inventory: [] }, controlStates: ['NOPE'] })
