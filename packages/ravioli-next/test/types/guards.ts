/**
 * Type tests of the guards contract (GUARDS-CONTRACT.md, tests 17 and 39). Every `@ts-expect-error` has a positive control
 * just above it. Red until the function form of `addActions` exists.
 */
import { Equal, Expect } from './helpers'
import { compose, createContainer, Player } from '../rig'

const factory = createContainer(Player)
  .addAcceptor('mark', { mutator: m => { m.gold += 1 } })
  .addActions({
    mark: () => [{ type: 'mark' as const }],
    load: { isAsync: true, action: async () => [{ type: 'mark' as const }] },
  })

const raw = () => [{ type: 'mark' as const }]

// ---- [17][G5][G7] --------------------------------------------------------------------------------------------------------

// an earlier layer compiles
export const earlier = factory.addActions(({ actions }) => ({
  once: () => actions.mark(),
  twice: () => compose(actions.mark(), actions.mark()),
}))
export const third = earlier.addActions(({ actions }) => ({ again: () => compose(actions.once(), actions.twice()) }))

// a sibling does not
export const sibling = factory.addActions(({ actions }) => ({
  first: () => actions.mark(),
  // @ts-expect-error `first` is declared beside it, not in an earlier layer
  second: () => actions.first(),
}))

// a later layer does not
// @ts-expect-error `later` is declared after
export const tooEarly = factory.addActions(({ actions }) => ({ use: () => actions.later() }))
export const afterwards = tooEarly.addActions({ later: () => raw() })

// an isAsync action is not handed
// @ts-expect-error `load` is asynchronous (C15)
export const asynchronous = factory.addActions(({ actions }) => ({ use: () => actions.load() }))

// a raw mutation in the function form does not compile
export const recordRaw = factory.addActions({ byHand: () => compose(raw()) })
// @ts-expect-error a literal is no handed part
export const literal = factory.addActions(() => ({ use: () => [{ type: 'mark' as const }] }))
// @ts-expect-error nor the output of a raw function beside a handed part
export const rawBeside = factory.addActions(({ actions }) => ({ use: () => compose(actions.mark(), raw()) }))

// ---- [39][G15] -----------------------------------------------------------------------------------------------------------

declare const instance: ReturnType<typeof factory.create>

// compose takes the function, and answers what a call answers
export const composed = () => instance.compose(({ mark }) => [mark()])
export type ReturnsAPromise = Expect<Equal<ReturnType<typeof composed>, Promise<void>>>

// @ts-expect-error the promises of instance.actions, as two arguments (Daniel's first form)
export const daniel = () => instance.compose(instance.actions.mark(), instance.actions.mark())
// @ts-expect-error a promise of instance.actions in the returned list
export const promised = () => instance.compose(() => [instance.actions.mark()])
// @ts-expect-error a list instead of the function
export const listed = () => instance.compose([{ type: 'mark' as const }])
// @ts-expect-error two functions
export const twoArguments = () => instance.compose(({ mark }) => [mark()], ({ mark }) => [mark()])
// @ts-expect-error a raw mutation in the returned list
export const rawInList = () => instance.compose(({ mark }) => compose(mark(), raw()))
// @ts-expect-error an isAsync action is not among the handed actions
export const loading = () => instance.compose(({ load }) => [load()])
