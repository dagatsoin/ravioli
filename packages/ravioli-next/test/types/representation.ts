/**
 * Type tests of the representation (T61; V1, V9, V13, V18 of spec/RAVIOLI-NEXT.md, lot R5). Every `@ts-expect-error` has a positive
 * control just above it. Red until lot R5 is coded: today `setRepresentation` does not exist, `addTransformation` does, and what a
 * reaction is given has five members.
 *
 * Reading of the contract (V13): the type of `instance.representation` is inferred from the return type of the transformation by the
 * mapping of `observable()`: a field has its type, an array of plain values is a `List`. `$id` is not a field of the type.
 */
import { Equal, Expect } from './helpers'
import { createContainer, List, Player } from '../rig'
import type { StaticTransformation, Transformation } from '../../src' // type-only: the names the package index exports (V1)

// [V1][T61] the two names are exported by the package index
export type TransformationIsExported = Transformation<any, any>
export type StaticTransformationIsExported = StaticTransformation<any>

const init = { gold: 1, capacity: 1, inventory: [] as string[] }

const base = createContainer(Player)
  .addAcceptor('payTax', { mutator: (m, { rate }: { rate: number }) => { m.gold -= rate } })
  .addControlState('RICH', ({ data }) => data.gold > 100)
  .addControlState('BROKE', ({ data }) => data.gold <= 0)

// [V1][V2][V13] the type of the representation follows what the transformation returns
export const shown = base.setRepresentation(({ data, controlStates }) => {
  type DataIsTheModel = Expect<Equal<typeof data.gold, number>>
  type ControlStatesAreNames = Expect<Equal<typeof controlStates[number], 'RICH' | 'BROKE'>>
  return {
    gold: data.gold,
    rich: controlStates.includes('RICH'),
    tags: data.inventory.toArray(),
    items: data.inventory.toArray().map(label => ({ $id: label, label })),
  }
})
declare const instance: ReturnType<typeof shown.create>
export type AFieldHasItsType = Expect<Equal<typeof instance.representation.gold, number>>
export type ABooleanIsABoolean = Expect<Equal<typeof instance.representation.rich, boolean>>
export type AnArrayOfScalarsIsAList = Expect<Equal<typeof instance.representation.tags, List<string>>>
export const itemLabel: string | undefined = instance.representation.items.at(0)?.label
// `$id` is not a field of an item (V14)
// @ts-expect-error `$id` is an identity, not a field
export const itemId = instance.representation.items.at(0)?.$id
// a name no result has does not compile
export const known = instance.representation.gold
// @ts-expect-error `nothing` is in no result
export const unknownName = instance.representation.nothing
export const container = instance.representationContainer

// [V18] a transformation bound to a control state names a declared one
export const bound = shown.setRepresentation('RICH', ({ data }) => ({ gold: data.gold, rich: true, tags: data.inventory.toArray(), items: [{ $id: 'x', label: 'x' }] }))
// @ts-expect-error `NOPE` is no control state
export const boundUnknown = shown.setRepresentation('NOPE', () => ({ gold: 1 }))

// [V13] with bound transformations the type is the union of theirs
const withTwo = base
  .setRepresentation(() => ({ a: 1 }))
  .setRepresentation('RICH', () => ({ b: 'x' }))
declare const two: ReturnType<typeof withTwo.create>['representation']
if ('a' in two) { const n: number = two.a; void n }
if ('b' in two) { const s: string = two.b; void s }

// [V1] the names of before 1.8 are not names of 2.0
// @ts-expect-error `addTransformation` is not a member of a factory
export const oldName = base.addTransformation(() => ({ gold: 1 }))
// @ts-expect-error nor `addStaticTransformation`
export const oldStatic = base.addStaticTransformation(() => ({ gold: 1 }))
export const newStatic = base.setStaticRepresentation(({ data, actions }) => ({ gold: data.gold, actions }))

// [V9] what a reaction is given has `representation`, typed as the instance's
export const reacting = shown.addStepReaction({
  when: args => {
    type SevenMembers = Expect<Equal<keyof typeof args, 'data' | 'controlStates' | 'previousControlStates' | 'outcome' | 'actions' | 'representation' | 'compose'>>
    return args.representation.gold > 0
  },
  do: args => {
    type RepresentationIsTyped = Expect<Equal<typeof args.representation.gold, number>>
  },
})
void init
