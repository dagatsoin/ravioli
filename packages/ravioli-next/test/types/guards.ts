/**
 * Type tests of the guards contract (GUARDS-CONTRACT.md, tests 17 and 39). Every `@ts-expect-error` has a positive control
 * just above it. Red until the function form of `addActions` exists.
 */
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
