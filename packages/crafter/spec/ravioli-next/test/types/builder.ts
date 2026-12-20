/**
 * Type tests of the builder (spec/RAVIOLI-NEXT.md, F6 and the schema of the General form). Every `@ts-expect-error` has a
 * positive control just above it. Red until the package exists (rig.ts imports '../src').
 */
import { Equal, Expect } from '../../../../test/types/helpers'
import { createContainer, List, Player } from '../rig'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

// the model type seen by a mutator is the one inferred from the schema
export const base = createContainer(Player).addAcceptor('payTax', {
  mutator: (m, { rate }: { rate: number }) => {
    const gold: number = m.gold
    const inventory: List<string> = m.inventory
    type GoldIsNumber = Expect<Equal<typeof m.gold, number>>
    type InventoryIsList = Expect<Equal<typeof m.inventory, List<string>>>
    m.gold = gold - rate
    inventory.push('x')
  },
})

// each call adds its name to the type of the factory
export const x = base.addAcceptor('b', { mutator: () => undefined }).addActions({ onlyInX: () => [{ type: 'b' }] })
export const y = base.addAcceptor('c', { mutator: () => undefined }).addActions({ onlyInY: () => [{ type: 'c' }] })
export const inX = x.create(init).actions.onlyInX
export const inY = y.create(init).actions.onlyInY

// negative: an action of x read on an instance of base, or of y (F6)
// @ts-expect-error `onlyInX` is not declared by base
export const notInBase = base.create(init).actions.onlyInX
// @ts-expect-error nor by the other extension
export const notInY = y.create(init).actions.onlyInX

// negative: a mutation type that no acceptor declares, in a typed action
export const typed = base.addActions({ ok: () => [{ type: 'payTax', payload: { rate: 0.1 } }] })
// @ts-expect-error `nope` is declared by no acceptor
export const untyped = base.addActions({ bad: () => [{ type: 'nope' }] })
