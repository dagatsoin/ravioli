/**
 * Type tests of lot R3 (R3 arbitration, A17; spec S11 and S17). Red until the types follow: today `ProposalOutcome` has no
 * `discarded` status and the argument of a step reaction is `any`.
 *
 * `[Q 1]` the `discarded` status; `[Q 4]` the six members (S11 as lot R5 amends it, V9) of the argument of a reaction (`data` is the model itself).
 */
import { Equal, Expect } from './helpers'
import { createContainer, Mutation, Player, ProposalOutcome } from '../rig'

// [S17][Q 1] a discarded record has the action and the reason; the three lists are there, empty
type Discarded = Extract<ProposalOutcome<Mutation>, { status: 'discarded' }>
export type DiscardedHasTheAction = Expect<Equal<Discarded['action'], string>>
export type DiscardedHasTheReasonCode = Expect<Equal<Discarded['reason']['code'], string>>
export type DiscardedHasTheLists = Expect<Equal<keyof Discarded extends infer K ? ('accepted' | 'rejected' | 'failed' | 'seq' | 'step') extends K ? true : false : never, true>>

// [S11][Q 4] `when` and `do` are given the six members, and `data` is the model as the schema infers it
export const reacting = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })
  .addStepReaction({
    when: args => {
      type SevenMembers = Expect<Equal<keyof typeof args, 'data' | 'controlStates' | 'previousControlStates' | 'outcome' | 'actions' | 'representation' | 'compose'>>
      return args.data.gold > 0
    },
    do: args => {
      type SevenMembers = Expect<Equal<keyof typeof args, 'data' | 'controlStates' | 'previousControlStates' | 'outcome' | 'actions' | 'representation' | 'compose'>>
      type DataIsTheModel = Expect<Equal<typeof args.data.gold, number>>
    },
  })
