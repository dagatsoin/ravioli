/**
 * Type test 9 of the trial `checkProposals` (CP1, CP5, CP7). Checked by `tsc --noEmit`. Every `@ts-expect-error` has a positive
 * control just above it. Red until the option and the member exist.
 */
import { Equal, Expect } from './helpers'
import { createContainer, Player } from '../rig'

const factory = createContainer(Player)
const init = { gold: 0, capacity: 1, inventory: [] as string[] }

// checkProposals?: boolean in the options of create
export const absent = factory.create(init, {})
export const on = factory.create(init, { checkProposals: true })
export const off = factory.create(init, { checkProposals: false })
export const withOthers = factory.create(init, { origin: 'a', checkProposals: true })
// @ts-expect-error a string is not a boolean
export const bad = factory.create(init, { checkProposals: 'yes' })

// checksProposals: boolean, read-only on the instance
declare const instance: ReturnType<typeof factory.create>
export type ChecksIsBoolean = Expect<Equal<typeof instance.checksProposals, boolean>>
export const read: boolean = instance.checksProposals
// @ts-expect-error read-only
instance.checksProposals = true
