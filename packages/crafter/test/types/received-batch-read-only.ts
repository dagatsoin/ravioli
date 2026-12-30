/**
 * K1, read-only received batches (spec/K1-OPEN-HISTORY.md, g)): the batch that the listener of `subscribe` gets, and the one
 * `lastBatch` answers, are a `ReadonlyBatch` on the three containers (a container, an observable container, a free
 * container). Types only, nothing at run time. No listener below is annotated, except those that pin the cost.
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control above it. Red until the public
 * types change.
 *
 * NOT refused: a write inside a patch value, so that a read of the value keeps its type.
 */
import { Batch, Container, FreeContainer, ObservableContainer, ReadonlyBatch } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer
declare const free: FreeContainer<{ a: number }>
declare const other: Container<typeof User>

export type ListenerTyping = [
  Expect<Equal<Parameters<Parameters<Container<typeof User>['subscribe']>[0]>[0], ReadonlyBatch>>,
  Expect<Equal<Parameters<Parameters<ObservableContainer['subscribe']>[0]>[0], ReadonlyBatch>>,
  Expect<Equal<Parameters<Parameters<FreeContainer<{ a: number }>['subscribe']>[0]>[0], ReadonlyBatch>>,
]

export type LastBatchTyping = [
  Expect<Equal<typeof c.lastBatch, ReadonlyBatch | undefined>>,
  Expect<Equal<typeof oc.lastBatch, ReadonlyBatch | undefined>>,
  Expect<Equal<typeof free.lastBatch, ReadonlyBatch | undefined>>,
]

// a batch that the user built is given as before
const literal: Batch = { id: 1, origin: 'o', patches: [] }
export const fromLiteral: void = other.applyBatch(literal)

// ---- the listener of `Container` -------------------------------------------------------------------------------------

export const stop = c.subscribe(b => {
  // reads keep their type
  const id: number = b.id
  const paths: string[] = b.patches.map(p => p.path)
  for (const p of b.patches) {
    if (p.op === 'replace') {
      const n: number = p.value
    }
    if (p.op === 'reorder') {
      const ids: string = p.order.join()
    }
  }

  // what must compile
  other.applyBatch(b)
  c.applyPatches(b.inverse!)
  other.applyBatch({ ...b, hash: 'h' })

  // the patches written into are taken first: an assignment would narrow the reference for the lines after it
  const patch = b.patches[0]
  const moved = b.patches[1]
  const undo = b.inverse![0]

  // @ts-expect-error `id` of a received batch is read-only
  b.id = 2
  // @ts-expect-error `patches` of a received batch is read-only
  b.patches = []
  // @ts-expect-error `patches.length` is read-only
  b.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  b.patches.push({ op: 'remove', path: '/name' })
  // @ts-expect-error `inverse.length` is read-only
  b.inverse!.length = 0
  // @ts-expect-error an element of `inverse` is read-only
  b.inverse![0] = undo
  // @ts-expect-error `path` of a patch is read-only
  moved.path = '/name'
  if (patch.op === 'replace') {
    // not refused: the value keeps its type, so that reads infer
    patch.value.label = 'forged'
    // @ts-expect-error `value` of a patch is read-only
    patch.value = 1
  }
  if (patch.op === 'reorder') {
    // @ts-expect-error `order` has no `push`
    patch.order.push('x')
  }
})

// ---- the listener of `ObservableContainer` ---------------------------------------------------------------------------

export const stopObservable = oc.subscribe(b => {
  const id: number = b.id
  const paths: string[] = b.patches.map(p => p.path)
  for (const p of b.patches) {
    if (p.op === 'replace') {
      const n: number = p.value
    }
    if (p.op === 'reorder') {
      const ids: string = p.order.join()
    }
  }

  other.applyBatch(b)
  c.applyPatches(b.inverse!)
  other.applyBatch({ ...b, hash: 'h' })

  const patch = b.patches[0]
  const moved = b.patches[1]
  const undo = b.inverse![0]

  // @ts-expect-error `id` of a received batch is read-only
  b.id = 2
  // @ts-expect-error `patches` of a received batch is read-only
  b.patches = []
  // @ts-expect-error `patches.length` is read-only
  b.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  b.patches.push({ op: 'remove', path: '/name' })
  // @ts-expect-error `inverse.length` is read-only
  b.inverse!.length = 0
  // @ts-expect-error an element of `inverse` is read-only
  b.inverse![0] = undo
  // @ts-expect-error `path` of a patch is read-only
  moved.path = '/name'
  if (patch.op === 'replace') {
    patch.value.label = 'forged'
    // @ts-expect-error `value` of a patch is read-only
    patch.value = 1
  }
  if (patch.op === 'reorder') {
    // @ts-expect-error `order` has no `push`
    patch.order.push('x')
  }
})

// ---- the listener of `FreeContainer` ---------------------------------------------------------------------------------

export const stopFree = free.subscribe(b => {
  const id: number = b.id
  const paths: string[] = b.patches.map(p => p.path)
  for (const p of b.patches) {
    if (p.op === 'replace') {
      const n: number = p.value
    }
    if (p.op === 'reorder') {
      const ids: string = p.order.join()
    }
  }

  other.applyBatch(b)
  c.applyPatches(b.inverse!)
  other.applyBatch({ ...b, hash: 'h' })

  const patch = b.patches[0]
  const moved = b.patches[1]
  const undo = b.inverse![0]

  // @ts-expect-error `id` of a received batch is read-only
  b.id = 2
  // @ts-expect-error `patches` of a received batch is read-only
  b.patches = []
  // @ts-expect-error `patches.length` is read-only
  b.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  b.patches.push({ op: 'remove', path: '/name' })
  // @ts-expect-error `inverse.length` is read-only
  b.inverse!.length = 0
  // @ts-expect-error an element of `inverse` is read-only
  b.inverse![0] = undo
  // @ts-expect-error `path` of a patch is read-only
  moved.path = '/name'
  if (patch.op === 'replace') {
    patch.value.label = 'forged'
    // @ts-expect-error `value` of a patch is read-only
    patch.value = 1
  }
  if (patch.op === 'reorder') {
    // @ts-expect-error `order` has no `push`
    patch.order.push('x')
  }
})

// ---- `lastBatch` -----------------------------------------------------------------------------------------------------

export function fromLastBatch(): void {
  const b = c.lastBatch!
  const id: number = b.id
  const paths: string[] = b.patches.map(p => p.path)
  other.applyBatch(b)
  c.applyPatches(b.inverse!)

  const patch = b.patches[0]
  const moved = b.patches[1]
  const undo = b.inverse![0]

  // @ts-expect-error `id` of a received batch is read-only
  c.lastBatch!.id = 2
  // @ts-expect-error `patches` of a received batch is read-only
  c.lastBatch!.patches = []
  // @ts-expect-error `patches.length` is read-only
  c.lastBatch!.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  c.lastBatch!.patches.push({ op: 'remove', path: '/name' })
  // @ts-expect-error `inverse.length` is read-only
  c.lastBatch!.inverse!.length = 0
  // @ts-expect-error an element of `inverse` is read-only
  c.lastBatch!.inverse![0] = undo
  // @ts-expect-error `path` of a patch is read-only
  moved.path = '/name'
  if (patch.op === 'replace') {
    patch.value.label = 'forged'
    // @ts-expect-error `value` of a patch is read-only
    patch.value = 1
  }
  if (patch.op === 'reorder') {
    // @ts-expect-error `order` has no `push`
    patch.order.push('x')
  }
}

export function fromObservableLastBatch(): void {
  const b = oc.lastBatch!
  const id: number = b.id
  const paths: string[] = b.patches.map(p => p.path)
  other.applyBatch(b)
  c.applyPatches(b.inverse!)

  const patch = b.patches[0]
  const moved = b.patches[1]
  const undo = b.inverse![0]

  // @ts-expect-error `id` of a received batch is read-only
  oc.lastBatch!.id = 2
  // @ts-expect-error `patches` of a received batch is read-only
  oc.lastBatch!.patches = []
  // @ts-expect-error `patches.length` is read-only
  oc.lastBatch!.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  oc.lastBatch!.patches.push({ op: 'remove', path: '/name' })
  // @ts-expect-error `inverse.length` is read-only
  oc.lastBatch!.inverse!.length = 0
  // @ts-expect-error an element of `inverse` is read-only
  oc.lastBatch!.inverse![0] = undo
  // @ts-expect-error `path` of a patch is read-only
  moved.path = '/name'
  if (patch.op === 'replace') {
    patch.value.label = 'forged'
    // @ts-expect-error `value` of a patch is read-only
    patch.value = 1
  }
  if (patch.op === 'reorder') {
    // @ts-expect-error `order` has no `push`
    patch.order.push('x')
  }
}

export function fromFreeLastBatch(): void {
  const b = free.lastBatch!
  const id: number = b.id
  const paths: string[] = b.patches.map(p => p.path)
  other.applyBatch(b)
  c.applyPatches(b.inverse!)

  const patch = b.patches[0]
  const moved = b.patches[1]
  const undo = b.inverse![0]

  // @ts-expect-error `id` of a received batch is read-only
  free.lastBatch!.id = 2
  // @ts-expect-error `patches` of a received batch is read-only
  free.lastBatch!.patches = []
  // @ts-expect-error `patches.length` is read-only
  free.lastBatch!.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  free.lastBatch!.patches.push({ op: 'remove', path: '/name' })
  // @ts-expect-error `inverse.length` is read-only
  free.lastBatch!.inverse!.length = 0
  // @ts-expect-error an element of `inverse` is read-only
  free.lastBatch!.inverse![0] = undo
  // @ts-expect-error `path` of a patch is read-only
  moved.path = '/name'
  if (patch.op === 'replace') {
    patch.value.label = 'forged'
    // @ts-expect-error `value` of a patch is read-only
    patch.value = 1
  }
  if (patch.op === 'reorder') {
    // @ts-expect-error `order` has no `push`
    patch.order.push('x')
  }
}

// ---- a store filled by a listener ------------------------------------------------------------------------------------

export const kept: ReadonlyBatch[] = []
export const keep = c.subscribe(b => { kept.push(b) })
export const keepObservable = oc.subscribe(b => { kept.push(b) })
export const keepFree = free.subscribe(b => { kept.push(b) })

// ---- the cost: what a user who wrote `Batch` has to change to `ReadonlyBatch` ----------------------------------------

export const mutableStore: Batch[] = []
// @ts-expect-error a received batch does not go into a `Batch[]`
export const fill = c.subscribe(b => { mutableStore.push(b) })
// @ts-expect-error a received batch does not go into a `Batch[]`
export const fillObservable = oc.subscribe(b => { mutableStore.push(b) })
// @ts-expect-error a received batch does not go into a `Batch[]`
export const fillFree = free.subscribe(b => { mutableStore.push(b) })

// @ts-expect-error a listener annotated `Batch` is refused
export const annotated = c.subscribe((b: Batch) => {})
// @ts-expect-error a listener annotated `Batch` is refused
export const annotatedObservable = oc.subscribe((b: Batch) => {})
// @ts-expect-error a listener annotated `Batch` is refused
export const annotatedFree = free.subscribe((b: Batch) => {})
