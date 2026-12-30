/**
 * Type tests of K1, the past cannot be modified (spec/K1-OPEN-HISTORY.md, g)). DECIDED BY DANIEL (2026-12-30): read-only types only,
 * nothing at run time. Writing into a received batch is refused by TypeScript: the batch, its `patches` and `inverse`, each patch and
 * its fields, the value included when that does not break the inference. A batch reaches user code three ways: the listener of
 * `subscribe`, `container.lastBatch`, `history.at(step).batch`. They take the place of KT1 to KT5.
 *
 * The `@ts-expect-error` lines are red (unused directive) until the types are made read-only. The other lines must compile, with
 * no cast.
 *
 * NOT refused: any write INSIDE a patch value (`value.label = ...`, `value.owner.name = ...`). The property `value` is read-only,
 * but what it holds keeps the type it has today: the batch is not typed by the model, and a read-only type there would end the
 * inference of a read such as `const n: number = patch.value` (Daniel told, 2026-12-30). `path` is a string: nothing to write inside.
 */
import type { Container } from '@warfog/crafter'
import { createContainer, Player } from '../rig'

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

const factory = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })

declare const instance: ReturnType<typeof factory.create>
declare const mirror: Container<typeof Player>

// ---- 1. the listener of `subscribe` -----------------------------------------------------------------------------------------

export const stop = instance.container.subscribe(batch => {
  // reads
  const id: number = batch.id
  const paths: string[] = batch.patches.map(p => p.path)
  const undone: number | undefined = batch.inverse?.length
  for (const p of batch.patches) {
    const path: string = p.path
    if (p.op === 'add' || p.op === 'replace') {
      const value = p.value
      const label: string = p.value.label
      const name: string = value.owner.name
      const n: number = p.value
    }
    if (p.op === 'reorder') {
      const ids: string = p.order.join()
    }
  }
  mirror.applyBatch(batch)
  mirror.applyPatches(batch.patches)
  instance.localFork(0, batch)

  // The patches written into below are taken first: after `batch.patches[0] = ...`, or `patch.op = ...`, TypeScript narrows the
  // same reference to what was assigned, and the lines after it would fail for another reason than the one they test.
  const patch = batch.patches[0]
  const other = batch.patches[1]
  const undo = batch.inverse![0]

  // writes: the batch and its two lists
  // @ts-expect-error `id` of a received batch is read-only
  batch.id = 2
  // @ts-expect-error `patches` of a received batch is read-only
  batch.patches = []
  // @ts-expect-error `patches.length` is read-only
  batch.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  batch.patches.push({ op: 'remove', path: '/gold' })
  // @ts-expect-error an element of `patches` is read-only
  batch.patches[0] = { op: 'remove', path: '/gold' }
  // @ts-expect-error `inverse` has no `pop`
  batch.inverse!.pop()
  // @ts-expect-error an element of `inverse` is read-only
  batch.inverse![0] = { op: 'remove', path: '/gold' }

  // writes: a patch and its value
  // @ts-expect-error `op` of a patch is read-only
  other.op = 'remove'
  // @ts-expect-error `path` of a patch is read-only
  other.path = '/gold'
  if (patch.op === 'replace') {
    // @ts-expect-error `value` of a patch is read-only
    patch.value = 1
    // not refused: the value keeps its type, so that reads infer (Daniel told, 2026-12-30)
    patch.value.label = 'forged'
    patch.value.owner.name = 'forged'
  }
  if (patch.op === 'reorder') {
    // @ts-expect-error `order` has no `push`
    patch.order.push('x')
  }
  if (undo.op === 'replace') {
    // @ts-expect-error `value` of an inverse patch is read-only
    undo.value = 99
    // not refused: the value keeps its type, so that reads infer (Daniel told, 2026-12-30)
    undo.value.label = 'forged'
  }
})

// ---- 2. `container.lastBatch` -----------------------------------------------------------------------------------------------

export function fromLastBatch(): void {
  const batch = instance.container.lastBatch!

  // reads
  const id: number = batch.id
  const first = batch.patches[0]
  if (first.op === 'replace') {
    const value = first.value
    const label: string = first.value.label
  }
  for (const p of batch.inverse ?? []) {
    const path: string = p.path
  }
  mirror.applyBatch(batch)
  instance.localFork(0, batch)

  // writes (the patches are taken first, as above)
  const patch = batch.patches[0]
  const other = batch.patches[1]
  const undo = batch.inverse![0]
  // @ts-expect-error `patches.length` is read-only
  batch.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  batch.patches.push({ op: 'remove', path: '/gold' })
  // @ts-expect-error an element of `patches` is read-only
  batch.patches[0] = { op: 'remove', path: '/gold' }
  // @ts-expect-error `inverse` has no `pop`
  batch.inverse!.pop()
  // @ts-expect-error `op` of a patch is read-only
  other.op = 'remove'
  // @ts-expect-error `path` of a patch is read-only
  other.path = '/gold'
  if (patch.op === 'replace') {
    // not refused: the value keeps its type, so that reads infer (Daniel told, 2026-12-30)
    patch.value.label = 'forged'
  }
  if (undo.op === 'replace') {
    // @ts-expect-error `value` of an inverse patch is read-only
    undo.value = 99
  }
}

// ---- the representation container of a factory with a transformation --------------------------------------------------------
// Its type is a union (the model's container or the one Ravioli owns): the parameters must infer with no annotation.

const shown = factory.setRepresentation(({ data }) => ({ gold: data.gold }))
declare const viewed: ReturnType<typeof shown.create>

export const stopViewed = viewed.representationContainer.subscribe(b => b.patches.map(p => p.path))
export const viewedPaths = viewed.representationContainer.lastBatch?.patches.map(p => p.path)
export const stopWritten = viewed.representationContainer.subscribe(b => {
  // @ts-expect-error `patches.length` is read-only
  b.patches.length = 0
})

// ---- 3. `history.at(step).batch`, on an open history ------------------------------------------------------------------------

export function fromHistory(): void {
  const opened = factory.create(init, { history: { open: true } })
  const batch = opened.history!.at(1).batch!

  // reads
  const id: number = batch.id
  const first = batch.patches[0]
  if (first.op === 'replace') {
    const value = first.value
    const label: string = first.value.label
  }
  for (const p of batch.inverse ?? []) {
    const path: string = p.path
  }
  mirror.applyBatch(batch)
  opened.localFork(0, batch)

  // writes (the patches are taken first, as above)
  const patch = batch.patches[0]
  const other = batch.patches[1]
  const undo = batch.inverse![0]
  // @ts-expect-error `patches.length` is read-only
  batch.patches.length = 0
  // @ts-expect-error `patches` has no `push`
  batch.patches.push({ op: 'remove', path: '/gold' })
  // @ts-expect-error an element of `patches` is read-only
  batch.patches[0] = { op: 'remove', path: '/gold' }
  // @ts-expect-error `inverse` has no `pop`
  batch.inverse!.pop()
  // @ts-expect-error `op` of a patch is read-only
  other.op = 'remove'
  // @ts-expect-error `path` of a patch is read-only
  other.path = '/gold'
  if (patch.op === 'replace') {
    // not refused: the value keeps its type, so that reads infer (Daniel told, 2026-12-30)
    patch.value.label = 'forged'
  }
  if (undo.op === 'replace') {
    // @ts-expect-error `value` of an inverse patch is read-only
    undo.value = 99
  }
}

// ---- 4. a Crafter mirror fed with a received batch --------------------------------------------------------------------------
// The mirror hands the very object it received to its own listeners: it is read-only there too.

declare const second: Container<typeof Player>

export const stopMirror = mirror.subscribe(b => {
  // reads
  const id: number = b.id
  const paths: string[] = b.patches.map(p => p.path)
  const undone: number = b.inverse!.length
  for (const p of b.patches) {
    if (p.op === 'replace') {
      const n: number = p.value
    }
    if (p.op === 'reorder') {
      const ids: string = p.order.join()
    }
  }
  second.applyBatch(b)

  // @ts-expect-error `inverse.length` is read-only
  b.inverse!.length = 0
  // @ts-expect-error `patches` has no `push`
  b.patches.push({ op: 'remove', path: '/gold' })
  // @ts-expect-error `id` of a received batch is read-only
  b.id = 2
})
