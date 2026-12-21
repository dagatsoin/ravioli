/**
 * Type tests of the proposal (spec/RAVIOLI-NEXT.md, "Types" and the list of tests). Checked by `tsc --noEmit` once the
 * package exists. Every `@ts-expect-error` has a positive control just above it. Red until then (rig.ts imports '../src').
 */
import { Equal, Expect } from './helpers'
import {
  Acceptor, all, compose, createContainer, Group, Mutation, num, list, model, Player, Proposal, ProposalOutcome, Reason, refuse, Refusal, str,
} from '../rig'

declare const a: Mutation
declare const b: Mutation
declare const c: Mutation

// all(...) is a Group of the mutations; compose(...) is a plain list
export const group: Group<Mutation> = all(a, [b], all(c))
export const plain: Proposal<Mutation> = compose(a, [b], all(c))
export const emptyGroup: Group<Mutation> = all()
export const emptyList: Proposal<Mutation> = compose()

// an action may return a plain list or a group
export const shop = createContainer(Player).addActions({
  listed: (n: number) => compose(a, [b]),
  grouped: (n: number) => all(a, b),
  bare: (n: number): Mutation[] => [a, b],
})

// the bound function of instance.actions returns Promise<void> (N20): it never carries the outcome
declare const instance: ReturnType<typeof shop.create>
export type ActionsReturnPromiseVoid = [
  Expect<Equal<ReturnType<typeof instance.actions.listed>, Promise<void>>>,
  Expect<Equal<ReturnType<typeof instance.actions.grouped>, Promise<void>>>,
  Expect<Equal<ReturnType<typeof instance.actions.bare>, Promise<void>>>,
]
// there is no `attempt`, no `settled` on the instance or on its actions
// @ts-expect-error `attempt` is removed
export const noAttempt = instance.attempt
// @ts-expect-error `settled` does not exist
export const noSettled = instance.settled

// a condition returns `true | Refusal`; a mutator returns void or a refusal
type M = { gold: number }
export const accepted: Acceptor<M, { amount: number }> = {
  condition: (m, p) => m.gold >= p.amount || refuse('GOLD_SHORT'),
  mutator: (m, p) => { m.gold -= p.amount },
}
export const refusingMutator: Acceptor<M, { amount: number }> = {
  condition: () => true,
  mutator: (m, p) => { if (m.gold < p.amount) return refuse({ code: 'X' }) },
}
// @ts-expect-error a condition that returns a boolean does not compile
export const booleanCondition: Acceptor<M, { amount: number }> = { condition: (m, p) => m.gold >= p.amount, mutator: () => undefined }
// @ts-expect-error nor does one that returns false
export const falseCondition: Acceptor<M, { amount: number }> = { condition: () => false, mutator: () => undefined }

// refuse('X') and refuse({ code: 'X' }) go where a reason goes; refuse(5) does not
export const stringReason: Refusal<string | Reason> = refuse('X')
export const objectReason: Refusal<string | Reason> = refuse({ code: 'X' })
// @ts-expect-error a number is not a reason
export const numberReason: Refusal<string | Reason> = refuse(5)

// the outcome has the five members
export type OutcomeShape = [
  // [R3 A17][Q 1] a `discarded` record adds `action` and `reason`: the six members are there whatever the status
  Expect<Equal<'seq' | 'step' | 'status' | 'accepted' | 'rejected' | 'failed' extends keyof ProposalOutcome<Mutation> ? true : false, true>>,
  Expect<Equal<ProposalOutcome<Mutation>['failed'][number]['error'], unknown>>,
  Expect<Equal<ProposalOutcome<Mutation>['failed'][number]['message'], string>>,
  Expect<Equal<ProposalOutcome<Mutation>['failed'][number]['path'], number[]>>,
  Expect<Equal<ProposalOutcome<Mutation>['seq'], number>>,
  Expect<Equal<ProposalOutcome<Mutation>['step'], number>>,
  Expect<Equal<ProposalOutcome<Mutation>['status'], 'stepped' | 'unchanged' | 'rejected' | 'discarded' | 'undone'>>,
]

// [R4 T14][U8] an `undone` record carries the error and its message
type Undone = Extract<ProposalOutcome<Mutation>, { status: 'undone' }>
export type UndoneHasTheError = Expect<Equal<Undone['error'], unknown>>
export type UndoneHasTheMessage = Expect<Equal<Undone['message'], string>>

// [R4 T14][U1] `awaited?: boolean` is an option of a reaction; `awaitAsync` is not (D12)
export const awaitedReaction = createContainer(Player).addStepReaction({ awaited: true, do: () => Promise.resolve() })
export const notAwaitedReaction = createContainer(Player).addStepReaction({ awaited: false, do: () => undefined })
export const awaitedOptional = createContainer(Player).addStepReaction({ do: () => undefined })
// @ts-expect-error `awaitAsync` was removed, it does not compile in a reaction literal
export const oldAlias = createContainer(Player).addStepReaction({ awaitAsync: true, do: () => Promise.resolve() })
export const modelUnused = model('Unused', { n: num, s: str, l: list(str) })
