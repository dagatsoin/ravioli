/**
 * The types of the fourth argument of `join` (spec/VIEWS-JOIN.md, JK9, JK14: JK-T1 to JK-T4).
 * Checked by `tsc --noEmit -p test/types`, never run. No function below has an annotation on its item.
 */
import { frozen, list, model, num, reference, str } from '@warfog/crafter'
import type { Free, InputOf, Instance, List } from '@warfog/crafter'
import { createContainer } from '../../src'
import { view } from '../../src/views'
import { Equal, Expect, Mutual } from './helpers'

const Card = model('Card', { _id: str, doc: frozen<any>({}) })
const Owner = model('Owner', { name: str })
const Prefab = model('Prefab', { _id: str, name: str, tag: str, weight: num, owner: reference(Owner) })
const Holder = model('Holder', { name: str, prefab: reference(Prefab, { onDelete: 'nullify' }) })
const Root = model('Root', { entities: list(Card), prefabs: list(Card), things: list(Prefab), holders: list(Holder) })
declare const data: Instance<typeof Root>
declare const input: InputOf<typeof Root>

const shownOf = <R extends object>(result: R) =>
  createContainer(Root).setRepresentation(() => result).create(input).representation

// ---- JK-T1 1: no annotation; `p.$id` is a string; the row type is that of the chain without `by` --------------------

const withBy = view(data.entities)
  .join('prefab', data.prefabs, e => e.doc.prefab, p => {
    type Id = Expect<Equal<typeof p.$id, string>>
    return p._id
  })
  .map((e, { prefab }) => ({ id: e._id, found: prefab?._id ?? '…' }))
const withoutBy = view(data.entities)
  .join('prefab', data.prefabs, e => e.doc.prefab)
  .map((e, { prefab }) => ({ id: e._id, found: prefab?._id ?? '…' }))
const first = shownOf({ a: withBy, b: withoutBy })
export type SameRows = Expect<Mutual<typeof first.a, typeof first.b>>

// ---- JK-T1 2: a field the model has not; a reference is not followed ------------------------------------------------

// @ts-expect-error JK-T1: the model has no `nope`
view(data.entities).join('prefab', data.prefabs, e => e.doc.prefab, p => p.nope)
// @ts-expect-error JK-T1: a reference of the record cannot be followed
view(data.entities).join('thing', data.things, e => e.doc.prefab, p => p.owner.name)

// ---- JK-T2: what `by` gives -----------------------------------------------------------------------------------------

view(data.entities).join('thing', data.things, e => e.doc.prefab, p => p._id)
view(data.entities).join('thing', data.things, e => e.doc.prefab, p => null)
view(data.entities).join('thing', data.things, e => e.doc.prefab, p => p.tag ?? undefined)
// @ts-expect-error JK-T2: a number
view(data.entities).join('thing', data.things, e => e.doc.prefab, p => p.weight)
// @ts-expect-error JK-T2: a boolean
view(data.entities).join('thing', data.things, e => e.doc.prefab, p => true)
// @ts-expect-error JK-T2: a reference
view(data.entities).join('thing', data.things, e => e.doc.prefab, p => p.owner)

// ---- JK-T3: `by` reads its record alone -----------------------------------------------------------------------------

// @ts-expect-error JK-T3: no second parameter
view(data.entities).join('prefab', data.prefabs, e => e.doc.prefab, (p, c) => p._id)
// @ts-expect-error JK-T3: nor after a `with`
view(data.entities).with({ q: 'a' }).join('prefab', data.prefabs, e => e.doc.prefab, (p, c) => p._id)

// ---- JK-T4: the joined object does not depend on `by` ---------------------------------------------------------------

// @ts-expect-error JK-T4: `prefab` may be undefined
view(data.entities).join('prefab', data.things, e => e.doc.prefab, p => p._id).map((e, { prefab }) => prefab.name)
view(data.entities).join('prefab', data.things, e => e.doc.prefab, p => p._id).map((e, { prefab }) => {
  const name = prefab?.name
  type Name = Expect<Equal<typeof name, string | undefined>>
  return 1
})

// ---- JK-T4: `undefined` as the fourth argument ----------------------------------------------------------------------

const undef = shownOf({
  rows: view(data.entities)
    .join('prefab', data.things, e => e.doc.prefab, undefined)
    .map((e, { prefab }) => ({ id: e._id, name: prefab?.name ?? '…' })),
})
export type Represented = Expect<Mutual<typeof undef.rows, List<Free<{ id: string; name: string }>>>>

// ---- JK9, the limits, pinned as compiling ---------------------------------------------------------------------------

view(data.holders).join('prefab', data.things, e => e.prefab, p => p._id)
view(data.entities).join('prefab', data.things, e => e.doc.prefab, p => p._id)
