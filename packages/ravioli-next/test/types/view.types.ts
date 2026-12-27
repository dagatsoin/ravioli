/**
 * The type of the representation of a factory whose results hold views, lot V1b (spec/VIEWS.md: VW12, AM13, M7, M1).
 * Checked by `tsc --noEmit -p test/types`, never run. No function below has an annotation on its item.
 */
import { bool, createFreeContainer, list, model, num, reference, str } from '@warfog/crafter'
import type { InputOf, Instance } from '@warfog/crafter'
import { createContainer } from '../../src'
import { view } from '../../src/views'
import type { ViewBelowTheRoot } from '../../src'
import { Equal, Expect } from './helpers'

const Prefab = model('Prefab', { name: str, weight: num })
const Place = model('Place', { street: str, owner: reference(Prefab) })
const Entity = model('Entity', { name: str, score: num, on: bool, prefab: reference(Prefab) })
/** The reference is under a child only. */
const Holder = model('Holder', { home: Place })
const Plain = model('Plain', { name: str, n: num })
const Root = model('Root', {
  title: str,
  entities: list(Entity),
  holders: list(Holder),
  plain: list(Plain),
})
declare const data: Instance<typeof Root>
declare const input: InputOf<typeof Root>

/** The type `instance.representation` has when a transformation returns `result`. */
const shownOf = <R extends object>(result: R) =>
  createContainer(Root).setRepresentation(() => result).create(input).representation

// ---- the representation ---------------------------------------------------------------------------------------------

const byName = view(data.plain)
const labels = view(data.entities).map(e => ({ id: e.$id, label: e.name }))

const shown = shownOf({
  title: data.title as string,
  open: labels,
  items: byName,
  count: byName.count(),
})

// VW12 a key whose value is a chain of rows is a list of those rows, a count is a number
export type Represented = [
  Expect<Equal<typeof shown.title, string>>,
  Expect<Equal<typeof shown.count, number>>,
]
export const firstLabel: string | undefined = shown.open.at(0)?.label
export const firstName: string | undefined = shown.items.at(0)?.name
export const openLength: number = shown.open.length
// VW12 DV16 the list is read as any Crafter tree
export const byId: string | undefined = shown.open.getById('x')?.label
// @ts-expect-error VW12: the row has the fields that map gave, no other
shown.open.at(0)?.score

// VW12 inside setRepresentation the item is inferred from the collection given to view, with no annotation
export const inferred = createContainer(Root)
  .setRepresentation(({ data }) => ({
    open: view(data.entities).where(e => e.on).map(e => {
      type Name = Expect<Equal<typeof e.name, string>>
      return { label: e.name }
    }),
  }))
  .create(input)
export const inferredLabel: string | undefined = inferred.representation.open.at(0)?.label

// ---- VW12 AM13: a chain anywhere but at a key of the root -----------------------------------------------------------

// VW12 AM13 under an object
const under = shownOf({ box: { inner: byName } })
// @ts-expect-error VW12, VW1 (M7): a chain under an object has an error type, not a list
under.box.inner.at(0)

// VW12 AM13 in a row of an array, whatever the data
declare const rows: Array<{ inner: typeof byName }>
const inRow = shownOf({ rows })
// @ts-expect-error VW12, VW1 (M7): a chain in a row has an error type, even if the array is empty
inRow.rows.at(0)?.inner.at(0)

// VW12 AM13 a chain under an object of a recursive result type: an error type at every level, and the compiler ends
interface Tree { readonly inner: typeof byName; readonly next: Tree | null }
declare const tree: Tree
const recursive = shownOf({ tree })
// no `@ts-expect-error` on the next two lines: it would swallow an error of depth (TS2589)
const threeDown = recursive.tree.next!.next!.next!.inner
export type ThreeDown = Expect<Equal<typeof threeDown, ViewBelowTheRoot>>
// @ts-expect-error VW12, VW1 (M7): the chain three objects further down has an error type, not a list
threeDown.at(0)

// ---- VW12 AM13: a list with no map whose item holds a reference -----------------------------------------------------

const raw = view(data.entities)
const rawWhere = view(data.entities).where(e => e.on)
const rawSorted = view(data.entities).orderBy('name')
const rawDeep = view(data.holders)
const refs = shownOf({ raw, rawWhere, rawSorted, rawDeep })
// @ts-expect-error VW12 (M1, S3): such a row cannot be written: the item holds a reference and there is no map
refs.raw.at(0)
// @ts-expect-error VW12 (M1): a where gives no row of its own
refs.rawWhere.at(0)
// @ts-expect-error VW12 (M1): nor does an orderBy
refs.rawSorted.at(0)
// @ts-expect-error VW12 (M1): the reference is under a child of the item
refs.rawDeep.at(0)

// VW12 a count over such an item is a number: no row is written
const counts = shownOf({ n: view(data.entities).count() })
export type Counted = Expect<Equal<typeof counts.n, number>>

// VW12 V13 what is not a chain is typed as today
const plain = shownOf({ a: 1 as number, b: { c: 'c' as string }, d: [] as number[] })
declare const today: ReturnType<typeof createFreeContainer<{ a: number; b: { c: string }; d: number[] }>>
export const sameA: typeof today.container.root.a = plain.a
export const sameB: typeof today.container.root.b.c = plain.b.c
