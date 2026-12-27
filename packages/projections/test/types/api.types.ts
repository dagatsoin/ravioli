/**
 * The types of a view, lot V1a (spec/VIEWS.md: VW12, DV13 as VW12 rewords it; spec/VIEWS-JOIN.md: JN-T8). Checked by
 * `tsc --noEmit -p tsconfig.json`, never run. No function below has an annotation on its item, unless it is refused.
 * The two refusals of AM13 show in the type of the representation, which is Ravioli's: they are tested with lot V1b.
 */
import { bool, custom, date, list, map, model, nullable, num, reference, set, str } from '@warfog/crafter'
import type { Instance } from '@warfog/crafter'
import { view } from '../../src'
import { Equal, Expect, Mutual } from './helpers'

class Decimal {
  value = '0'
  hydrate(state: { value: string }): void {
    this.value = state.value
  }
  subscribe(_listener: (state: { value: string }) => void): () => void {
    return () => {}
  }
}

const Prefab = model('Prefab', { name: str, weight: num })
const Place = model('Place', { street: str, owner: reference(Prefab) })
const Line = model('Line', { label: str, prefab: reference(Prefab) })
const Entity = model('Entity', {
  name: str,
  score: num,
  on: bool,
  note: nullable(str),
  prefab: reference(Prefab),
  maybe: reference(Prefab, { onDelete: 'nullify' }),
  home: Place,
  lines: list(Line),
  refs: list(reference(Prefab)),
  byRef: map(reference(Prefab)),
  scores: map(num),
  byName: map(Prefab),
  flags: set(str),
  due: date,
  price: custom('Decimal', Decimal),
})
/** The reference is under a child only. */
const Holder = model('Holder', { home: Place })
const Plain = model('Plain', { name: str, n: num })
const Root = model('Root', {
  entities: list(Entity),
  holders: list(Holder),
  plain: list(Plain),
  byKey: map(Plain),
  tags: list(str),
})
declare const data: Instance<typeof Root>

// ---- VW12: the forms of an item, one test each ----------------------------------------------------------------------

// VW12 a leaf is itself
view(data.entities).where(e => {
  type Leaves = [
    Expect<Equal<typeof e.name, string>>,
    Expect<Equal<typeof e.score, number>>,
    Expect<Equal<typeof e.on, boolean>>,
    Expect<Equal<typeof e.note, string | null>>,
  ]
  return true
})

// VW12 $id is on the item, and the item is read-only
view(data.entities).where(e => {
  type Id = Expect<Equal<typeof e.$id, string>>
  // @ts-expect-error VW12, FN2: the item is a frozen copy, its fields cannot be written
  e.name = 'x'
  // @ts-expect-error DV13: a field that the model has not
  e.colour
  return true
})

// VW12 a model inside the item is its fields, read-only
view(data.entities).where(e => {
  type Child = Expect<Equal<typeof e.home.street, string>>
  // @ts-expect-error VW12: read-only below the item too
  e.home.street = 'x'
  return true
})

// VW12 a list is a read-only array, with no method of Crafter's
view(data.entities).where(e => {
  const length: number = e.lines.length
  const labels: string[] = e.lines.map(l => l.label)
  type Label = Expect<Equal<typeof e.lines[number]['label'], string>>
  // @ts-expect-error VW12, FN3: no getById on an array
  e.lines.getById('x')
  // @ts-expect-error VW12: the array is read-only, it has no push
  e.lines.push(e.lines[0])
  // @ts-expect-error VW12: the array is read-only, its items cannot be replaced
  e.lines[0] = e.lines[1]
  return labels.length === length
})

// VW12 a map is a record
view(data.entities).where(e => {
  const scores: Readonly<Record<string, number>> = e.scores
  const weight: number = e.byName['k'].weight
  // @ts-expect-error VW12: a record, not a Map: there is no get to call
  e.byName.get('k')
  return scores['a'] > weight
})

// VW12 a set is an array
view(data.entities).where(e => {
  const flags: readonly string[] = e.flags
  // @ts-expect-error VW12: an array, not a Set
  e.flags.has('x')
  return flags.length > 0
})

// VW12 a reference is { $ref: string } and nothing of its target
view(data.entities).where(e => {
  type Ref = [
    Expect<Mutual<typeof e.prefab, { readonly $ref: string }>>,
    Expect<Equal<typeof e.prefab.$ref, string>>,
    Expect<Equal<typeof e.refs[number]['$ref'], string>>,
    Expect<Equal<typeof e.byRef[string]['$ref'], string>>,
    Expect<Equal<typeof e.lines[number]['prefab']['$ref'], string>>,
    Expect<Equal<typeof e.home.owner.$ref, string>>,
  ]
  // @ts-expect-error JN-T8: a reference cannot be followed
  e.prefab.name
  // @ts-expect-error JN-T8: nor inside a child
  e.home.owner.name
  // @ts-expect-error JN-T8: nor inside a list of children
  e.lines[0].prefab.name
  // @ts-expect-error JN-T8: nor in a list of references
  e.refs[0].name
  // @ts-expect-error JN-T8: nor inside a map
  e.byRef['k'].name
  // @ts-expect-error VW12: a nullable reference may be null
  e.maybe.$ref
  const id: string | undefined = e.maybe?.$ref
  return id === e.prefab.$ref
})

// VW12 a date is { $custom: 'Date', state: number }
view(data.entities).where(e => {
  type Due = [
    Expect<Mutual<typeof e.due, { readonly $custom: 'Date'; readonly state: number }>>,
    Expect<Equal<typeof e.due.$custom, 'Date'>>,
    Expect<Equal<typeof e.due.state, number>>,
  ]
  // @ts-expect-error VW12: the copy holds no Date object
  e.due.getTime()
  return true
})

// VW12 a custom is { $custom: string, state }
view(data.entities).where(e => {
  type Price = [
    Expect<Equal<typeof e.price.$custom, string>>,
    Expect<Mutual<typeof e.price.state, { readonly value: string }>>,
  ]
  // @ts-expect-error VW12: the copy holds no instance of the class
  e.price.value
  return true
})

// ---- the words: inferred with no annotation (VW12, DV13) ------------------------------------------------------------

// VW12 the item of a view of a Map is inferred as well
view(data.byKey).where(a => {
  type Item = [Expect<Equal<typeof a.name, string>>, Expect<Equal<typeof a.n, number>>, Expect<Equal<typeof a.$id, string>>]
  return true
})

// VW2 with types the second argument of where and map
view(data.entities)
  .with({ px: 1, label: 'a' })
  .where((e, c) => {
    type Context = [Expect<Equal<typeof c.px, number>>, Expect<Equal<typeof c.label, string>>]
    // @ts-expect-error VW2: a key that the value of with has not
    c.py
    return e.score > c.px
  })
  .map((e, c) => {
    type Context = Expect<Equal<typeof c.px, number>>
    return e.name + c.label
  })

// DV13 map types the row, which where and orderBy receive
view(data.entities)
  .map(e => ({ label: e.name, rank: e.score }))
  .where(r => {
    type Row = [Expect<Equal<typeof r.label, string>>, Expect<Equal<typeof r.rank, number>>]
    // @ts-expect-error DV13: the row has no field of the item
    r.name
    return true
  })
  .orderBy('rank', 'desc')

view(data.entities).map(e => e.name).orderBy(name => {
  type Row = Expect<Equal<typeof name, string>>
  return name
})
view(data.plain).orderBy('name')

// ---- DV13: what does not compile -------------------------------------------------------------------------------------

// @ts-expect-error DV13: a list of leaves is no source
view(data.tags)
// @ts-expect-error DV13: where takes the item and the value of with, no third parameter
view(data.plain).where((a: any, b: any, c: any) => true)
// @ts-expect-error DV9: orderBy does not receive the value of with
view(data.plain).with({ a: 1 }).orderBy((row: any, c: any) => 1)
// @ts-expect-error DV13: a field name that the row has not
view(data.plain).orderBy('zzz')
// @ts-expect-error DV13: a field name of the item, after a map that drops it
view(data.plain).map(e => ({ label: e.name })).orderBy('name')
// @ts-expect-error DV9: dir is asc or desc
view(data.plain).orderBy('name', 'up')
// @ts-expect-error DV5: nothing follows count
view(data.plain).count().where(() => true)
// @ts-expect-error DV5: nothing follows orderBy
view(data.plain).orderBy('name').map(() => 1)
// @ts-expect-error DV5: one with only
view(data.plain).with({ a: 1 }).with({ b: 2 })
// @ts-expect-error DV5: with comes first
view(data.plain).where(() => true).with({ a: 1 })

// ---- VW3: the public type of a chain shows its words only ------------------------------------------------------------

// @ts-expect-error VW3: shape is an internal name
view(data.plain).shape
// @ts-expect-error VW3: source is an internal name
view(data.plain).source
// @ts-expect-error VW3: head is an internal name
view(data.plain).head
