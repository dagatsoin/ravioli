/**
 * The types of the join, lot J2 (spec/VIEWS-JOIN.md, JN17: JN-T1 to JN-T8 and the rulings under JN-T8; VW12, AM13).
 * Checked by `tsc --noEmit -p test/types`, never run. No function below has an annotation on its item.
 * No case depends on the number of parameters of `join`.
 */
import { bool, lazy, list, map, model, reference, str } from '@warfog/crafter'
import type { Free, IdentifiedType, InputOf, Instance, List, Ref } from '@warfog/crafter'
import type { Item } from '@warfog/projections'
import { createContainer } from '../../src'
import { view } from '../../src/views'
import type { ViewRowHoldsAReference } from '../../src'
import { Equal, Expect, Mutual } from './helpers'

const Prefab = model('Prefab', { name: str, archived: bool })
type PrefabValue = Instance<typeof Prefab>
/** A model that refers to itself needs its interface written by hand, each reference field as `Ref<…>`. */
interface EntityValue {
  name: string
  tag: string
  prefab: Ref<PrefabValue> | null
  inside: Ref<EntityValue> | null
}
const Entity: IdentifiedType<EntityValue, any, any> = model('Entity', {
  name: str,
  tag: str,
  prefab: reference(Prefab, { onDelete: 'nullify' }),
  inside: reference(lazy((): typeof Entity => Entity), { onDelete: 'nullify' }),
})
const Fixture = model('Fixture', { name: str, prefab: reference(Prefab) })
const Quest = model('Quest', { title: str })
/** A subset of the fields of `Prefab`. */
const Tag = model('Tag', { name: str })
const Root = model('Root', {
  entities: list(Entity),
  prefabs: list(Prefab),
  fixtures: list(Fixture),
  quests: list(Quest),
  tags: list(Tag),
  byKey: map(Prefab),
})
declare const data: Instance<typeof Root>
declare const input: InputOf<typeof Root>

const shownOf = <R extends object>(result: R) =>
  createContainer(Root).setRepresentation(() => result).create(input).representation

// ---- 1. JN-T1: no annotation ----------------------------------------------------------------------------------------

export const example = view(data.entities)
  .join('prefab', data.prefabs, e => {
    type Name = Expect<Equal<typeof e.name, string>>
    return e.prefab
  })
  .where((e, { prefab }) => {
    type Name = Expect<Equal<typeof e.name, string>>
    type Joined = Expect<Mutual<typeof prefab, Item<PrefabValue> | undefined>>
    return prefab?.archived !== true
  })
  .map((e, { prefab }) => {
    type Name = Expect<Equal<typeof e.name, string>>
    return { name: e.name, prefab: prefab?.name ?? '…' }
  })
export const exampleRow = example.where(row => {
  type Row = Expect<Equal<typeof row, { name: string; prefab: string }>>
  return true
})

// ---- 2. JN-T2: a joined object may be absent ------------------------------------------------------------------------

view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => {
  type Joined = Expect<Mutual<typeof prefab, Item<PrefabValue> | undefined>>
  return 1
})
// @ts-expect-error JN-T2: `prefab` may be undefined
view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => prefab.name)

// ---- 3. JN-T3 -------------------------------------------------------------------------------------------------------

// @ts-expect-error JN-T3: the joined model has no `colour`
view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => prefab?.colour)

// ---- 4. JN-T4 -------------------------------------------------------------------------------------------------------

// @ts-expect-error JN-T4: no join of the chain is named `quest`
view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { quest }) => 1)

// ---- 5. JN-T5: the collection holds the model the reference designates ----------------------------------------------

// @ts-expect-error JN-T5: a list of another model
view(data.entities).join('prefab', data.quests, e => e.prefab)
// @ts-expect-error JN-T5: a list of a model with a subset of the fields
view(data.entities).join('prefab', data.tags, e => e.prefab)

// ---- 6. JN-T5: a text, null and undefined are accepted for any list -------------------------------------------------

view(data.entities).join('a', data.quests, e => e.tag)
view(data.entities).join('a', data.quests, e => e.prefab?.$ref)
view(data.entities).join('a', data.tags, () => null)
view(data.entities).join('a', data.tags, () => undefined)

// ---- 7. JN-T5: what a key may not give ------------------------------------------------------------------------------

// @ts-expect-error JN-T5: a number
view(data.entities).join('a', data.prefabs, () => 1)
// @ts-expect-error JN-T5: an object that is no reference
view(data.entities).join('a', data.prefabs, e => ({ id: e.tag }))
// @ts-expect-error JN-T5: the item itself is no reference
view(data.entities).join('a', data.prefabs, e => e)

// ---- 8. JN-T6: joins add up -----------------------------------------------------------------------------------------

view(data.entities)
  .join('prefab', data.prefabs, e => e.prefab)
  .join('quest', data.quests, e => e.tag)
  .map((e, { prefab, quest }) => {
    type Joined = [
      Expect<Mutual<typeof prefab, Item<PrefabValue> | undefined>>,
      Expect<Equal<NonNullable<typeof quest>['title'], string>>,
    ]
    const absent: undefined extends typeof quest ? true : false = true
    return 1
  })

// ---- 9. JN-T6: with `with` ------------------------------------------------------------------------------------------

view(data.entities)
  .with({ min: 1 })
  .join('prefab', data.prefabs, e => e.prefab)
  .map((e, c) => {
    type Second = [
      Expect<Equal<typeof c.min, number>>,
      Expect<Mutual<typeof c.prefab, Item<PrefabValue> | undefined>>,
    ]
    return 1
  })

// ---- 10. JN-T6: a list joined to itself -----------------------------------------------------------------------------

view(data.entities).join('inside', data.entities, e => e.inside).map((e, { inside }) => {
  const name: string | undefined = inside?.name
  type Name = Expect<Equal<typeof name, string | undefined>>
  return 1
})

// ---- 11. JN-T8: a reference of the item names its target and nothing more -------------------------------------------

// @ts-expect-error JN-T8: a reference that is never null is not followed
view(data.fixtures).map(e => e.prefab.name)
// @ts-expect-error JN-T8: nor is one that may be null
view(data.entities).map(e => e.prefab?.name)
view(data.fixtures).join('prefab', data.prefabs, e => e.prefab)
view(data.entities).join('prefab', data.prefabs, e => e.prefab)
view(data.entities).map(e => {
  const id = e.prefab?.$ref
  type Id = Expect<Equal<typeof id, string | undefined>>
  return 1
})

// ---- 12. JN-T8: a joined object is a copy ---------------------------------------------------------------------------

// @ts-expect-error JN-T8: a reference inside a joined object is not followed
view(data.entities).join('inside', data.entities, e => e.inside).map((e, { inside }) => inside?.inside?.name)
view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => {
  const id = prefab?.$id
  type Id = Expect<Equal<typeof id, string | undefined>>
  return 1
})
view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => {
  // @ts-expect-error JN-T8: a joined object is read-only
  if (prefab) prefab.name = 'x'
  return 1
})

// ---- 13. the second parameter of a key is the value of `with` -------------------------------------------------------

view(data.entities).with({ on: true }).join('prefab', data.prefabs, (e, c) => (c.on ? e.prefab : null))
// @ts-expect-error JN2: a key does not read what another join found
view(data.entities).join('prefab', data.prefabs, e => e.prefab).join('again', data.prefabs, (e, { prefab }) => null)
// @ts-expect-error JN2: nor after a `with`
view(data.entities).with({ on: true }).join('a', data.prefabs, e => e.tag).join('b', data.prefabs, (e, { a }) => null)

// ---- 14. where `join` stands ----------------------------------------------------------------------------------------

view(data.entities).with({ on: true }).join('a', data.prefabs, e => e.prefab)
view(data.entities).join('a', data.prefabs, e => e.prefab).join('b', data.prefabs, e => e.tag)
// @ts-expect-error JN1: no join after a where
view(data.entities).where(() => true).join('a', data.prefabs, e => e.tag)
// @ts-expect-error JN1: no join after a map
view(data.entities).map(e => ({ tag: e.tag })).join('a', data.prefabs, e => e.tag)
// @ts-expect-error JN1: no with after a join
view(data.entities).join('a', data.prefabs, e => e.tag).with({ on: true })

// ---- 15. JN16: a Map is not joined in this version ------------------------------------------------------------------

// @ts-expect-error JN16: the joined collection is a list
view(data.entities).join('a', data.byKey, e => e.tag)

// ---- 16. JN-T7: the type of the representation ----------------------------------------------------------------------

const shown = shownOf({
  entities: example,
  total: view(data.entities).join('prefab', data.prefabs, e => e.prefab).count(),
})
export type Represented = [
  Expect<Mutual<typeof shown.entities, List<Free<{ name: string; prefab: string }>>>>,
  Expect<Equal<typeof shown.total, number>>,
]
export const firstPrefab: string | undefined = shown.entities.at(0)?.prefab
// @ts-expect-error JN-T7: the row has the fields that map gave, no other
shown.entities.at(0)?.quest

// ---- 17. JN6 VW12: a join with no map over an item that holds a reference -------------------------------------------

const raw = shownOf({ rows: view(data.entities).join('prefab', data.prefabs, e => e.prefab) })
export type Raw = Expect<Equal<typeof raw.rows, ViewRowHoldsAReference>>
// @ts-expect-error VW12 (AM13): such a row cannot be written
raw.rows.at(0)

// ---- 18. JN2 JN-T4: the name is a text written in place -------------------------------------------------------------

declare const joinName: string
// @ts-expect-error JN2: a name typed `string` would make every member of the second argument a joined object
view(data.entities).join(joinName, data.prefabs, e => e.prefab)
