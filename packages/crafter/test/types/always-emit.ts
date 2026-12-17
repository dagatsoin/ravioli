/**
 * Type tests of the `alwaysEmit` option and of `container.lastBatch` (spec/API.md section 3, choice 51).
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { Batch, Container, createContainer } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>

export const withOption = createContainer(User, { alwaysEmit: true })
export const withFalse = createContainer(User, { alwaysEmit: false, inverse: true })
export const withoutOption = createContainer(User, {})

export const last: Batch | undefined = c.lastBatch
export const lastOfOption: Batch | undefined = withOption.lastBatch
export const lastId: number | undefined = c.lastBatch?.id
export const lastInverse: unknown = c.lastBatch?.inverse

export type AlwaysEmitTyping = [
  Expect<Equal<typeof c.lastBatch, Batch | undefined>>,
]

// @ts-expect-error alwaysEmit is a boolean
createContainer(User, { alwaysEmit: 'yes' })
// @ts-expect-error lastBatch is read-only
c.lastBatch = undefined
// @ts-expect-error lastBatch may be undefined: it must be narrowed before use
export const unnarrowed: number = c.lastBatch.id
// @ts-expect-error unknown option
createContainer(User, { alwaysEmits: true })
