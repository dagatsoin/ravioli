/**
 * Type tests of `computed(fn, options?)` with `{ compare: 'reference' | 'content' }` (spec/API.md section 5,
 * "Compared by content"; content is the default, `'reference'` the option). Checked by `tsc --noEmit -p
 * test/types`. Every `@ts-expect-error` has a positive control just above it. Red until the option lands (today
 * `computed` takes one argument).
 */
import { computed, Container, ObservableContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer

// the option is optional and does not change the type of the result
export const plain = c.computed(() => [1, 2])
export const byRef = c.computed(() => [1, 2], { compare: 'reference' })
export const byContent = c.computed(() => [1, 2], { compare: 'content' })
export const empty = c.computed(() => 'x', {})
export const viaObservable = oc.computed(() => ({ k: 1 }), { compare: 'content' })
export const viaModule = computed(() => ({ k: 1 }), { compare: 'content' })

export type ByContent = Expect<Equal<ReturnType<typeof byContent.get>, number[]>>
export type ViaModule = Expect<Equal<ReturnType<typeof viaModule.get>, { k: number }>>

// positive control for the next lines
export const ok = c.computed(() => 1, { compare: 'content' })
// @ts-expect-error 'deep' is not a way to compare
export const bad = c.computed(() => 1, { compare: 'deep' })
// @ts-expect-error the options are an object
export const notObject = c.computed(() => 1, 'content')
// @ts-expect-error no other option
export const other = c.computed(() => 1, { compareBy: 'content' })
