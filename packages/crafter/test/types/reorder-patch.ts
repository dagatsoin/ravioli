/**
 * Type tests of the `reorder` variant of `Patch` (spec/API.md section 6, choice 52). Checked by `tsc --noEmit`.
 * Every `@ts-expect-error` has a positive control of the same shape just above it.
 */
import { Batch, Patch } from '../../src'
import { Equal, Expect, Mutual } from './helpers'

type Reorder = Extract<Patch, { op: 'reorder' }>

export type ReorderPatchShape = [
  // the variant is part of the published union, with this very shape: no from, no after, no value
  Expect<Equal<Reorder, { op: 'reorder'; path: string; order: string[] }>>,
  Expect<Equal<Reorder['order'], string[]>>,
  Expect<Equal<Reorder['path'], string>>,
  Expect<Equal<Patch['op'], 'add' | 'remove' | 'replace' | 'move' | 'reorder'>>,
  // the four others are untouched
  Expect<Mutual<Extract<Patch, { op: 'move' }>, { op: 'move'; from: string; path: string; after?: string | null }>>,
  Expect<Mutual<Extract<Patch, { op: 'remove' }>, { op: 'remove'; path: string }>>,
  // a batch carries it, in `patches` and in `inverse`
  Expect<Equal<Batch['patches'][number], Patch>>,
  Expect<Equal<NonNullable<Batch['inverse']>[number], Patch>>,
]

export const control: Patch = { op: 'reorder', path: '/items', order: ['a', 'b', 'c'] }
export const controlEmpty: Patch = { op: 'reorder', path: '', order: [] }
export const batch: Batch = { id: 1, origin: 'o', patches: [control], inverse: [control] }

// @ts-expect-error `order` is mandatory
export const noOrder: Patch = { op: 'reorder', path: '/items' }
// @ts-expect-error `path` is mandatory
export const noPath: Patch = { op: 'reorder', order: ['a'] }
// @ts-expect-error the keys are strings, never numbers
export const numbers: Patch = { op: 'reorder', path: '/levels', order: [1, 2, 3] }
// @ts-expect-error `order` is an array, not a string
export const aString: Patch = { op: 'reorder', path: '/items', order: 'abc' }
// @ts-expect-error a `reorder` has no `from`
export const withFrom: Patch = { op: 'reorder', path: '/items', from: '/other', order: ['a'] }
// @ts-expect-error a `reorder` has no `after`
export const withAfter: Patch = { op: 'reorder', path: '/items', order: ['a'], after: null }
// @ts-expect-error a `reorder` has no `value`
export const withValue: Patch = { op: 'reorder', path: '/items', order: ['a'], value: 1 }
// @ts-expect-error the operation is spelled `reorder`
export const misspelled: Patch = { op: 'reorders', path: '/items', order: ['a'] }

// narrowing on `op` gives `order` and removes it from the other variants (the switch is exhaustive)
export function describePatch(p: Patch): string {
  switch (p.op) {
    case 'reorder': {
      const order: string[] = p.order
      return order.join(',')
    }
    case 'move': return p.from
    case 'add': return String(p.value)
    case 'replace': return String(p.value)
    case 'remove': return p.path
    default: {
      const unreachable: never = p
      return unreachable
    }
  }
}

export function noOrderOnMove(p: Patch): void {
  if (p.op === 'move') {
    // @ts-expect-error `order` does not exist on a move
    void p.order
  }
  if (p.op === 'reorder') {
    void p.order // control
    // @ts-expect-error `from` does not exist on a reorder
    void p.from
  }
}
