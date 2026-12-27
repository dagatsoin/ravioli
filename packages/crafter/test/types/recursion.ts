/**
 * Recursion through `lazy` needs an explicit annotation (TypeScript limit), as in MobX State Tree.
 *
 * The annotation is `IdentifiedType<V, S, I>` (spec/API.md section 8): a recursive model that a `reference` may point
 * at must be annotated with it, because a bare `Type<V, S, I>` is not known to be identified.
 *
 * Why this is not a tautology: `Instance<typeof Tree>` is TreeValue by the annotation, whatever `model` computes. What
 * checks `model`, `list`, `nullable` and `lazy` is the ASSIGNMENT of their result to the annotated const (it must be
 * assignable to the declared V, S and I), and the wrong annotations below, which must be refused.
 */
import {
  Container, createContainer, IdentifiedType, Instance, InputOf, lazy, list, List, model, nullable, num, Ref, reference,
  SnapshotOf, str, Type,
} from '../../src'
import { Equal, Expect } from './helpers'

interface TreeValue {
  name: string
  parent: TreeValue | null
  children: List<TreeValue>
}
interface TreeSnapshot {
  name: string
  parent: TreeSnapshot | null
  children: TreeSnapshot[]
}
interface TreeInput {
  name: string
  parent?: TreeInput | null
  children?: TreeInput[]
}

// control: the right annotation compiles (assignment of the model result to the declared types)
export const Tree: IdentifiedType<TreeValue, TreeSnapshot, TreeInput> = model('Tree', {
  name: str,
  parent: nullable(lazy((): typeof Tree => Tree)),
  children: list(lazy((): typeof Tree => Tree)),
})

export type RecursionChecks = [
  Expect<Equal<Instance<typeof Tree>, TreeValue>>,
  Expect<Equal<SnapshotOf<typeof Tree>, TreeSnapshot>>,
  Expect<Equal<InputOf<typeof Tree>, TreeInput>>,
  Expect<Equal<Instance<typeof Tree>['children'], List<TreeValue>>>,
]

// ---- the annotation is really checked against what the constructors compute -----------------------------------
interface WrongValue {
  name: string
  children: List<number> // the model below holds a list of itself, not a list of numbers
}
// @ts-expect-error `children` is a list of WrongValue, not of numbers: the assignment fails
export const WrongTree: IdentifiedType<WrongValue, any, any> = model('WrongTree', {
  name: str,
  children: list(lazy((): typeof WrongTree => WrongTree)),
})

// `late` is gone (renamed `lazy`, no alias)
// @ts-expect-error `late` is no longer exported
import { late } from '../../src'
export const lateIsGone = late

interface MissingValue {
  name: string
  // `size` is declared here but the model has no such prop
  size: number
}
// @ts-expect-error a prop missing from the model: the declared value is not satisfied
export const MissingProp: IdentifiedType<MissingValue, any, any> = model('MissingProp', { name: str })

// control for the two lines above: a correct small annotation compiles
export const SizedProp: IdentifiedType<{ name: string; size: number }, any, any> = model('SizedProp', { name: str, size: num })

declare const root: Instance<typeof Tree>
export const depthTwo: string | undefined = root.children.at(0)?.children.at(0)?.name
export const parentName: string | undefined = root.parent?.name

// the pattern that keeps hover types short
export interface TreeNode extends Instance<typeof Tree> {}
export const asNode: TreeNode = root

// ---- a recursive model as the root of a container --------------------------------------------------------
export type TreeContainer = Container<typeof Tree>
export type RootChecks = [
  Expect<Equal<TreeContainer['root'], TreeValue>>,
  Expect<Equal<ReturnType<TreeContainer['getSnapshot']>, TreeSnapshot>>,
]
export const treeContainer: TreeContainer = createContainer(Tree, { input: { name: 'root', children: [{ name: 'kid' }] } })

// ---- a reference to a recursive model --------------------------------------------------------------------
export const Pointer = model('Pointer', {
  label: str,
  at: reference(Tree),
  maybeAt: reference(Tree, { onDelete: 'nullify' }),
})

export type ReferenceToRecursive = [
  // a reference value carries the Ref mark of its target
  Expect<Equal<Instance<typeof Pointer>['at'], Ref<TreeValue>>>,
  // the Ref mark, nullable with onDelete 'nullify'
  Expect<Equal<Instance<typeof Pointer>['maybeAt'], Ref<TreeValue> | null>>,
  // the Ref mark is optional: a plain target stays assignable, recursive ones included
  Expect<Equal<TreeValue extends Instance<typeof Pointer>['at'] ? true : false, true>>,
  Expect<Equal<SnapshotOf<typeof Pointer>['at'], { $ref: string }>>,
  Expect<Equal<SnapshotOf<typeof Pointer>['maybeAt'], { $ref: string } | null>>,
  Expect<Equal<InputOf<typeof Pointer>['at'], { $ref: string }>>,
]

// `IdentifiedType` carries a member that `Type` does not have (section 8): the two are not structurally equal.
export type IdentifiedIsDistinct = [
  Expect<Equal<IdentifiedType<TreeValue, TreeSnapshot, TreeInput> extends Type<TreeValue, TreeSnapshot, TreeInput> ? true : false, true>>,
  Expect<Equal<Type<TreeValue, TreeSnapshot, TreeInput> extends IdentifiedType<TreeValue, TreeSnapshot, TreeInput> ? true : false, false>>,
  Expect<Equal<typeof str extends IdentifiedType<string, string, string> ? true : false, false>>,
  Expect<Equal<ReturnType<typeof list> extends IdentifiedType<any, any, any> ? true : false, false>>,
]
// @ts-expect-error a primitive type is not an identified type
export const notIdentified: IdentifiedType<string, string, string> = str

// A bare `Type<V, S, I>` annotation is not identified: `reference` to it does not compile (the contract of section 8).
export const PlainAnnotated: Type<TreeValue, TreeSnapshot, TreeInput> = Tree // control: widening is fine
// @ts-expect-error a plain Type annotation is not known to be identified
export const badPointer = reference(PlainAnnotated)
// @ts-expect-error nor with the nullify option
export const badPointerNullify = reference(PlainAnnotated, { onDelete: 'nullify' })
